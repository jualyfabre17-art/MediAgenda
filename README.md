# MediAgenda

Sistema web para la gestión de pacientes, catálogo médico y programación/seguimiento de citas médicas (Primer Release), desarrollado bajo metodología Agile-Scrum para el proyecto final de Programación III.

## Funcionalidades del Primer Release
- **Autenticación:** inicio y cierre de sesión para el área de recepción (`recepcion` / `medi123`).
- **Gestión de pacientes:** registro con validación de campos obligatorios y cédula/identificación única, búsqueda en tiempo real y edición de datos de contacto.
- **Catálogo médico:** consulta de médicos, especialidades y horarios de atención.
- **Agenda y control de citas:** creación de citas, validación de fechas pasadas, prevención de choque de horarios para un mismo médico en citas activas, filtros por fecha/médico/paciente/estado, reprogramación, cambio de estado (*Programada*, *Confirmada*, *Atendida*, *Cancelada*) y contadores resumen.

## Estructura del repositorio
- `MediAgendaApp/`: aplicación web del primer Release (`index.html`, `styles.css`, `app.js`).
- `MediAgendaSeleniumTests/`: suite de pruebas automatizadas en C# con NUnit y Selenium WebDriver.
- `docs/`: documentación y respaldos del proyecto.

## Ejecución local
Abre `MediAgendaApp/index.html` directamente en un navegador de escritorio moderno (Google Chrome o Microsoft Edge) o sírvelo desde un servidor local.
