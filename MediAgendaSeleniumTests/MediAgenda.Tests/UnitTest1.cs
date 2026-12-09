using System.Globalization;
using OpenQA.Selenium;
using OpenQA.Selenium.Chrome;
using OpenQA.Selenium.Support.UI;

namespace MediAgenda.Tests;

[TestFixture]
public class MediAgendaTests
{
    private IWebDriver _driver = null!;
    private WebDriverWait _wait = null!;
    private string _appUrl = null!;

    [SetUp]
    public void SetUp()
    {
        var baseDir = AppContext.BaseDirectory;
        var htmlPath = Path.GetFullPath(Path.Combine(baseDir, "..", "..", "..", "..", "..", "MediAgendaApp", "index.html"));
        Assert.That(File.Exists(htmlPath), Is.True, $"No se encontró index.html en: {htmlPath}");

        _appUrl = new Uri(htmlPath).AbsoluteUri;

        var options = new ChromeOptions();
        options.AddArgument("--window-size=1366,768");

        _driver = new ChromeDriver(options);
        _wait = new WebDriverWait(_driver, TimeSpan.FromSeconds(10));

        _driver.Navigate().GoToUrl(_appUrl);
        ((IJavaScriptExecutor)_driver).ExecuteScript("localStorage.clear();");
        _driver.Navigate().Refresh();
    }

    [TearDown]
    public void TearDown()
    {
        _driver.Quit();
        _driver.Dispose();
    }

    private void LoginAsReception()
    {
        _driver.FindElement(By.Id("login-username")).Clear();
        _driver.FindElement(By.Id("login-username")).SendKeys("recepcion");
        _driver.FindElement(By.Id("login-password")).Clear();
        _driver.FindElement(By.Id("login-password")).SendKeys("medi123");
        _driver.FindElement(By.Id("btn-login")).Click();

        _wait.Until(d => !d.FindElement(By.Id("dashboard-section")).GetAttribute("class")!.Contains("hidden"));
    }

    private void CreatePatient(string name, string doc, string phone, string email)
    {
        _driver.FindElement(By.Id("patient-name")).Clear();
        _driver.FindElement(By.Id("patient-name")).SendKeys(name);
        _driver.FindElement(By.Id("patient-doc")).Clear();
        _driver.FindElement(By.Id("patient-doc")).SendKeys(doc);
        _driver.FindElement(By.Id("patient-phone")).Clear();
        _driver.FindElement(By.Id("patient-phone")).SendKeys(phone);
        _driver.FindElement(By.Id("patient-email")).Clear();
        _driver.FindElement(By.Id("patient-email")).SendKeys(email);
        _driver.FindElement(By.Id("btn-save-patient")).Click();
    }

    [Test]
    public void AT01_LoginValido_MuestraPanelRecepcion()
    {
        LoginAsReception();
        var badgeText = _driver.FindElement(By.Id("session-user-badge")).Text;
        Assert.That(badgeText, Does.Contain("recepcion"));
    }

    [Test]
    public void AT02_LoginInvalido_BloqueaAccesoYNotificaError()
    {
        _driver.FindElement(By.Id("login-username")).SendKeys("recepcion");
        _driver.FindElement(By.Id("login-password")).SendKeys("clave_mala");
        _driver.FindElement(By.Id("btn-login")).Click();

        var msg = _wait.Until(d => d.FindElement(By.Id("login-message")).Text);
        Assert.That(msg, Does.Contain("Credenciales inválidas"));
        Assert.That(_driver.FindElement(By.Id("dashboard-section")).GetAttribute("class"), Does.Contain("hidden"));
    }

    [Test]
    public void AT03_RegistroPacienteValido_YRechazoPorCedulaDuplicada()
    {
        LoginAsReception();

        CreatePatient("Ana Gómez", "001-9876543-2", "809-555-0199", "ana.gomez@correo.com");
        var feedbackOk = _wait.Until(d => d.FindElement(By.Id("global-feedback")).Text);
        Assert.That(feedbackOk, Does.Contain("Paciente registrado correctamente"));
        Assert.That(_driver.FindElement(By.Id("patients-tbody")).Text, Does.Contain("001-9876543-2"));

        CreatePatient("Ana Gómez Duplicada", "001-9876543-2", "809-555-0188", "otro@correo.com");
        var feedbackDup = _wait.Until(d => d.FindElement(By.Id("global-feedback")).Text);
        Assert.That(feedbackDup, Does.Contain("Ya existe un paciente registrado con esa identificación"));
    }

    [Test]
    public void AT04_AgendarCitaValida_YRechazarChoqueMismoMedicoMismaFechaHora()
    {
        LoginAsReception();
        CreatePatient("Luis Pérez", "001-4455667-1", "809-555-0122", "luis.perez@correo.com");
        _wait.Until(d => d.FindElement(By.Id("global-feedback")).Text.Contains("Paciente registrado correctamente"));

        var futureDate = DateTime.Today.AddDays(3).ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);
        var timeSlot = "10:30";

        new SelectElement(_driver.FindElement(By.Id("appt-patient"))).SelectByIndex(1);
        new SelectElement(_driver.FindElement(By.Id("appt-doctor"))).SelectByIndex(1);

        var dateInput = _driver.FindElement(By.Id("appt-date"));
        ((IJavaScriptExecutor)_driver).ExecuteScript("arguments[0].value = arguments[1]; arguments[0].dispatchEvent(new Event('change'));", dateInput, futureDate);

        var timeInput = _driver.FindElement(By.Id("appt-time"));
        ((IJavaScriptExecutor)_driver).ExecuteScript("arguments[0].value = arguments[1]; arguments[0].dispatchEvent(new Event('change'));", timeInput, timeSlot);

        _driver.FindElement(By.Id("appt-reason")).SendKeys("Consulta general");
        _driver.FindElement(By.Id("btn-create-appt")).Click();

        var okMsg = _wait.Until(d => d.FindElement(By.Id("global-feedback")).Text);
        Assert.That(okMsg, Does.Contain("Cita agendada con éxito"));
        Assert.That(_driver.FindElement(By.Id("count-programada")).Text, Is.EqualTo("1"));

        // Intentar segunda cita con el mismo médico, fecha y hora
        new SelectElement(_driver.FindElement(By.Id("appt-patient"))).SelectByIndex(1);
        new SelectElement(_driver.FindElement(By.Id("appt-doctor"))).SelectByIndex(1);
        ((IJavaScriptExecutor)_driver).ExecuteScript("arguments[0].value = arguments[1]; arguments[0].dispatchEvent(new Event('change'));", _driver.FindElement(By.Id("appt-date")), futureDate);
        ((IJavaScriptExecutor)_driver).ExecuteScript("arguments[0].value = arguments[1]; arguments[0].dispatchEvent(new Event('change'));", _driver.FindElement(By.Id("appt-time")), timeSlot);
        _driver.FindElement(By.Id("appt-reason")).SendKeys("Segunda cita en mismo turno");
        _driver.FindElement(By.Id("btn-create-appt")).Click();

        var conflictMsg = _wait.Until(d => d.FindElement(By.Id("global-feedback")).Text);
        Assert.That(conflictMsg, Does.Contain("ya tiene una cita activa en esa fecha y hora"));
    }

    [Test]
    public void AT05_LimiteFechaPasada_ImpideAgendarCita()
    {
        LoginAsReception();
        CreatePatient("Carla Núñez", "001-2233445-6", "809-555-0144", "carla.nunez@correo.com");
        _wait.Until(d => d.FindElement(By.Id("global-feedback")).Text.Contains("Paciente registrado correctamente"));

        var pastDate = DateTime.Today.AddDays(-1).ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);

        new SelectElement(_driver.FindElement(By.Id("appt-patient"))).SelectByIndex(1);
        new SelectElement(_driver.FindElement(By.Id("appt-doctor"))).SelectByIndex(1);
        ((IJavaScriptExecutor)_driver).ExecuteScript("arguments[0].value = arguments[1]; arguments[0].dispatchEvent(new Event('change'));", _driver.FindElement(By.Id("appt-date")), pastDate);
        ((IJavaScriptExecutor)_driver).ExecuteScript("arguments[0].value = arguments[1]; arguments[0].dispatchEvent(new Event('change'));", _driver.FindElement(By.Id("appt-time")), "09:00");
        _driver.FindElement(By.Id("appt-reason")).SendKeys("Prueba de fecha pasada");
        _driver.FindElement(By.Id("btn-create-appt")).Click();

        var errMsg = _wait.Until(d => d.FindElement(By.Id("global-feedback")).Text);
        Assert.That(errMsg, Does.Contain("No se permite agendar citas en fechas pasadas"));
    }
}
