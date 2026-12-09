const STORAGE_KEYS = {
  SESSION: "mediagenda_session",
  PATIENTS: "mediagenda_patients",
  DOCTORS: "mediagenda_doctors",
  APPOINTMENTS: "mediagenda_appointments"
};

const DEFAULT_DOCTORS = [
  { id: "doc-1", name: "Dra. Laura Méndez", specialty: "Medicina General", schedule: "Lun–Vie 08:00–16:00" },
  { id: "doc-2", name: "Dr. Carlos Herrera", specialty: "Pediatría", schedule: "Lun–Vie 09:00–17:00" },
  { id: "doc-3", name: "Dra. Sofía Guzmán", specialty: "Cardiología", schedule: "Mar–Sáb 08:00–14:00" }
];

const VALID_USER = { username: "recepcion", password: "medi123" };

function loadData(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function saveData(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function ensureSeedDoctors() {
  const existing = loadData(STORAGE_KEYS.DOCTORS, null);
  if (!existing || existing.length === 0) {
    saveData(STORAGE_KEYS.DOCTORS, DEFAULT_DOCTORS);
    return DEFAULT_DOCTORS;
  }
  return existing;
}

function setFeedback(el, message, isError = false) {
  if (!el) return;
  el.textContent = message;
  el.classList.remove("error", "success");
  if (message) {
    el.classList.add(isError ? "error" : "success");
  }
}

function getTodayISO() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function hasScheduleConflict(appointments, doctorId, date, time, ignoreApptId = null) {
  return appointments.some((appt) => {
    if (ignoreApptId && appt.id === ignoreApptId) return false;
    const isActive = appt.status === "Programada" || appt.status === "Confirmada";
    return isActive && appt.doctorId === doctorId && appt.date === date && appt.time === time;
  });
}

// Elementos del DOM
const loginSection = document.getElementById("login-section");
const dashboardSection = document.getElementById("dashboard-section");
const loginForm = document.getElementById("login-form");
const loginMessage = document.getElementById("login-message");
const globalFeedback = document.getElementById("global-feedback");
const sessionUserBadge = document.getElementById("session-user-badge");

const patientForm = document.getElementById("patient-form");
const patientSearchInput = document.getElementById("patient-search");
const patientsTbody = document.getElementById("patients-tbody");
const doctorsTbody = document.getElementById("doctors-tbody");

const appointmentForm = document.getElementById("appointment-form");
const apptPatientSelect = document.getElementById("appt-patient");
const apptDoctorSelect = document.getElementById("appt-doctor");
const filterDoctorSelect = document.getElementById("filter-doctor");
const appointmentsTbody = document.getElementById("appointments-tbody");

function syncAuthView() {
  const session = loadData(STORAGE_KEYS.SESSION, null);
  if (session && session.username) {
    loginSection.classList.add("hidden");
    dashboardSection.classList.remove("hidden");
    sessionUserBadge.textContent = `Usuario activo: ${session.username}`;
    renderAll();
  } else {
    dashboardSection.classList.add("hidden");
    loginSection.classList.remove("hidden");
  }
}

loginForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const username = document.getElementById("login-username").value.trim();
  const password = document.getElementById("login-password").value.trim();

  if (!username || !password) {
    setFeedback(loginMessage, "Debe ingresar usuario y contraseña.", true);
    return;
  }

  if (username !== VALID_USER.username || password !== VALID_USER.password) {
    setFeedback(loginMessage, "Credenciales inválidas. Verifique usuario y contraseña.", true);
    return;
  }

  saveData(STORAGE_KEYS.SESSION, { username });
  setFeedback(loginMessage, "");
  loginForm.reset();
  syncAuthView();
});

document.getElementById("btn-logout").addEventListener("click", () => {
  localStorage.removeItem(STORAGE_KEYS.SESSION);
  setFeedback(globalFeedback, "");
  syncAuthView();
});

// Pacientes
patientForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const editId = document.getElementById("patient-edit-id").value.trim();
  const name = document.getElementById("patient-name").value.trim();
  const doc = document.getElementById("patient-doc").value.trim();
  const phone = document.getElementById("patient-phone").value.trim();
  const email = document.getElementById("patient-email").value.trim();

  if (!name || !doc || !phone || !email) {
    setFeedback(globalFeedback, "Todos los campos del paciente son obligatorios.", true);
    return;
  }

  const patients = loadData(STORAGE_KEYS.PATIENTS, []);
  const duplicate = patients.some(
    (p) => p.doc.toLowerCase() === doc.toLowerCase() && p.id !== editId
  );

  if (duplicate) {
    setFeedback(globalFeedback, "Ya existe un paciente registrado con esa identificación.", true);
    return;
  }

  if (editId) {
    const idx = patients.findIndex((p) => p.id === editId);
    if (idx !== -1) {
      patients[idx] = { ...patients[idx], name, doc, phone, email };
      saveData(STORAGE_KEYS.PATIENTS, patients);
      setFeedback(globalFeedback, "Datos del paciente actualizados correctamente.", false);
    }
    resetPatientForm();
  } else {
    patients.push({
      id: "pat-" + Date.now(),
      name,
      doc,
      phone,
      email
    });
    saveData(STORAGE_KEYS.PATIENTS, patients);
    setFeedback(globalFeedback, "Paciente registrado correctamente.", false);
    patientForm.reset();
  }

  renderPatients();
  renderAppointmentSelectors();
});

function resetPatientForm() {
  document.getElementById("patient-edit-id").value = "";
  document.getElementById("btn-cancel-edit-patient").classList.add("hidden");
  document.getElementById("btn-save-patient").textContent = "Guardar paciente";
  patientForm.reset();
}

document.getElementById("btn-cancel-edit-patient").addEventListener("click", resetPatientForm);

patientSearchInput.addEventListener("input", renderPatients);

function startEditPatient(patientId) {
  const patients = loadData(STORAGE_KEYS.PATIENTS, []);
  const patient = patients.find((p) => p.id === patientId);
  if (!patient) return;

  document.getElementById("patient-edit-id").value = patient.id;
  document.getElementById("patient-name").value = patient.name;
  document.getElementById("patient-doc").value = patient.doc;
  document.getElementById("patient-phone").value = patient.phone;
  document.getElementById("patient-email").value = patient.email;
  document.getElementById("btn-cancel-edit-patient").classList.remove("hidden");
  document.getElementById("btn-save-patient").textContent = "Actualizar paciente";
}

function renderPatients() {
  const patients = loadData(STORAGE_KEYS.PATIENTS, []);
  const query = (patientSearchInput.value || "").trim().toLowerCase();

  const filtered = patients.filter(
    (p) =>
      p.name.toLowerCase().includes(query) ||
      p.doc.toLowerCase().includes(query)
  );

  patientsTbody.innerHTML = "";
  if (filtered.length === 0) {
    patientsTbody.innerHTML = `<tr><td colspan="5">No se encontraron pacientes.</td></tr>`;
    return;
  }

  filtered.forEach((p) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${p.name}</td>
      <td>${p.doc}</td>
      <td>${p.phone}</td>
      <td>${p.email}</td>
      <td><button type="button" class="btn btn-secondary btn-sm" data-edit-patient="${p.id}">Editar</button></td>
    `;
    patientsTbody.appendChild(tr);
  });

  patientsTbody.querySelectorAll("[data-edit-patient]").forEach((btn) => {
    btn.addEventListener("click", () => startEditPatient(btn.dataset.editPatient));
  });
}

// Médicos
function renderDoctors() {
  const doctors = ensureSeedDoctors();
  doctorsTbody.innerHTML = "";
  doctors.forEach((d) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${d.name}</td>
      <td>${d.specialty}</td>
      <td>${d.schedule}</td>
    `;
    doctorsTbody.appendChild(tr);
  });
}

function renderAppointmentSelectors() {
  const patients = loadData(STORAGE_KEYS.PATIENTS, []);
  const doctors = ensureSeedDoctors();
  const currentFilterDoc = filterDoctorSelect.value;

  apptPatientSelect.innerHTML = `<option value="">Seleccione un paciente</option>`;
  patients.forEach((p) => {
    const opt = document.createElement("option");
    opt.value = p.id;
    opt.textContent = `${p.name} (${p.doc})`;
    apptPatientSelect.appendChild(opt);
  });

  apptDoctorSelect.innerHTML = `<option value="">Seleccione un médico</option>`;
  filterDoctorSelect.innerHTML = `<option value="">Todos los médicos</option>`;
  doctors.forEach((d) => {
    const opt1 = document.createElement("option");
    opt1.value = d.id;
    opt1.textContent = `${d.name} - ${d.specialty}`;
    apptDoctorSelect.appendChild(opt1);

    const opt2 = document.createElement("option");
    opt2.value = d.id;
    opt2.textContent = d.name;
    filterDoctorSelect.appendChild(opt2);
  });

  filterDoctorSelect.value = currentFilterDoc;
}

// Citas
appointmentForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const patientId = apptPatientSelect.value;
  const doctorId = apptDoctorSelect.value;
  const date = document.getElementById("appt-date").value;
  const time = document.getElementById("appt-time").value;
  const reason = document.getElementById("appt-reason").value.trim();

  if (!patientId || !doctorId || !date || !time || !reason) {
    setFeedback(globalFeedback, "Debe completar todos los campos obligatorios para agendar la cita.", true);
    return;
  }

  if (date < getTodayISO()) {
    setFeedback(globalFeedback, "No se permite agendar citas en fechas pasadas.", true);
    return;
  }

  const appointments = loadData(STORAGE_KEYS.APPOINTMENTS, []);
  if (hasScheduleConflict(appointments, doctorId, date, time)) {
    setFeedback(globalFeedback, "El médico ya tiene una cita activa en esa fecha y hora.", true);
    return;
  }

  appointments.push({
    id: "appt-" + Date.now(),
    patientId,
    doctorId,
    date,
    time,
    reason,
    status: "Programada"
  });

  saveData(STORAGE_KEYS.APPOINTMENTS, appointments);
  setFeedback(globalFeedback, "Cita agendada con éxito.", false);
  appointmentForm.reset();
  renderAppointments();
});

function updateAppointmentStatus(apptId, newStatus) {
  const appointments = loadData(STORAGE_KEYS.APPOINTMENTS, []);
  const appt = appointments.find((a) => a.id === apptId);
  if (!appt) return;

  appt.status = newStatus;
  saveData(STORAGE_KEYS.APPOINTMENTS, appointments);
  setFeedback(globalFeedback, `Estado actualizado a ${newStatus}.`, false);
  renderAppointments();
}

function rescheduleAppointment(apptId, newDate, newTime) {
  if (!newDate || !newTime) {
    setFeedback(globalFeedback, "Indique fecha y hora válidas para reprogramar.", true);
    return;
  }

  if (newDate < getTodayISO()) {
    setFeedback(globalFeedback, "No se puede reprogramar hacia una fecha pasada.", true);
    return;
  }

  const appointments = loadData(STORAGE_KEYS.APPOINTMENTS, []);
  const appt = appointments.find((a) => a.id === apptId);
  if (!appt) return;

  if (hasScheduleConflict(appointments, appt.doctorId, newDate, newTime, appt.id)) {
    setFeedback(globalFeedback, "Conflicto de horario: el médico ya tiene una cita activa en ese turno.", true);
    return;
  }

  appt.date = newDate;
  appt.time = newTime;
  saveData(STORAGE_KEYS.APPOINTMENTS, appointments);
  setFeedback(globalFeedback, "Cita reprogramada correctamente.", false);
  renderAppointments();
}

function renderSummary(appointments) {
  const counts = {
    Programada: 0,
    Confirmada: 0,
    Atendida: 0,
    Cancelada: 0
  };
  appointments.forEach((a) => {
    if (counts[a.status] !== undefined) counts[a.status]++;
  });
  document.getElementById("count-programada").textContent = counts.Programada;
  document.getElementById("count-confirmada").textContent = counts.Confirmada;
  document.getElementById("count-atendida").textContent = counts.Atendida;
  document.getElementById("count-cancelada").textContent = counts.Cancelada;
}

function renderAppointments() {
  const appointments = loadData(STORAGE_KEYS.APPOINTMENTS, []);
  const patients = loadData(STORAGE_KEYS.PATIENTS, []);
  const doctors = ensureSeedDoctors();

  renderSummary(appointments);

  const fDate = document.getElementById("filter-date").value;
  const fDoctor = filterDoctorSelect.value;
  const fPatient = (document.getElementById("filter-patient").value || "").trim().toLowerCase();
  const fStatus = document.getElementById("filter-status").value;

  const filtered = appointments.filter((a) => {
    const pat = patients.find((p) => p.id === a.patientId);
    const patName = pat ? pat.name.toLowerCase() : "";
    if (fDate && a.date !== fDate) return false;
    if (fDoctor && a.doctorId !== fDoctor) return false;
    if (fPatient && !patName.includes(fPatient)) return false;
    if (fStatus && a.status !== fStatus) return false;
    return true;
  });

  appointmentsTbody.innerHTML = "";
  if (filtered.length === 0) {
    appointmentsTbody.innerHTML = `<tr><td colspan="7">No hay citas que coincidan con el filtro.</td></tr>`;
    return;
  }

  filtered.forEach((a) => {
    const pat = patients.find((p) => p.id === a.patientId);
    const doc = doctors.find((d) => d.id === a.doctorId);
    const tr = document.createElement("tr");
    tr.dataset.apptId = a.id;
    tr.innerHTML = `
      <td>${pat ? pat.name : "Paciente eliminado"}</td>
      <td>${doc ? doc.name : "Médico"}</td>
      <td>${a.date}</td>
      <td>${a.time}</td>
      <td>${a.reason}</td>
      <td class="appt-status">${a.status}</td>
      <td>
        <div class="inline-actions">
          <select class="status-select" aria-label="Cambiar estado">
            <option value="Programada" ${a.status === "Programada" ? "selected" : ""}>Programada</option>
            <option value="Confirmada" ${a.status === "Confirmada" ? "selected" : ""}>Confirmada</option>
            <option value="Atendida" ${a.status === "Atendida" ? "selected" : ""}>Atendida</option>
            <option value="Cancelada" ${a.status === "Cancelada" ? "selected" : ""}>Cancelada</option>
          </select>
          <input type="date" class="resched-date" value="${a.date}" />
          <input type="time" class="resched-time" value="${a.time}" />
          <button type="button" class="btn btn-secondary btn-sm btn-resched">Reprogramar</button>
        </div>
      </td>
    `;

    tr.querySelector(".status-select").addEventListener("change", (ev) => {
      updateAppointmentStatus(a.id, ev.target.value);
    });

    tr.querySelector(".btn-resched").addEventListener("click", () => {
      const newDate = tr.querySelector(".resched-date").value;
      const newTime = tr.querySelector(".resched-time").value;
      rescheduleAppointment(a.id, newDate, newTime);
    });

    appointmentsTbody.appendChild(tr);
  });
}

["filter-date", "filter-doctor", "filter-patient", "filter-status"].forEach((id) => {
  document.getElementById(id).addEventListener("input", renderAppointments);
  document.getElementById(id).addEventListener("change", renderAppointments);
});

document.getElementById("btn-clear-filters").addEventListener("click", () => {
  document.getElementById("filter-date").value = "";
  filterDoctorSelect.value = "";
  document.getElementById("filter-patient").value = "";
  document.getElementById("filter-status").value = "";
  renderAppointments();
});

function renderAll() {
  renderDoctors();
  renderPatients();
  renderAppointmentSelectors();
  renderAppointments();
}

syncAuthView();