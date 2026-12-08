import { Specialty, Doctor, DoctorAvailabilityResponse, Appointment, AdminUser, DateBlock, AuditLog } from './types.ts';

const TOKEN_KEY = 'hep_admin_token';

export const authStorage = {
  getToken: () => localStorage.getItem(TOKEN_KEY),
  setToken: (token: string) => localStorage.setItem(TOKEN_KEY, token),
  clearToken: () => localStorage.removeItem(TOKEN_KEY)
};

async function handleResponse<T>(res: Response): Promise<T> {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Error ${res.status}: ${res.statusText}`);
  }
  return data as T;
}

export const api = {
  // Public
  getSpecialties: () => fetch('/api/specialties').then(r => handleResponse<Specialty[]>(r)),
  
  getDoctors: (specialtyId?: number) => {
    const url = specialtyId ? `/api/doctors?specialty_id=${specialtyId}` : '/api/doctors';
    return fetch(url).then(r => handleResponse<Doctor[]>(r));
  },

  getDoctorAvailability: (doctorId: number) => {
    return fetch(`/api/doctors/${doctorId}/availability`).then(r => handleResponse<DoctorAvailabilityResponse>(r));
  },

  bookAppointment: (bookingData: {
    doctor_id: number;
    appointment_date: string;
    time_slot?: string;
    first_name: string;
    last_name: string;
    dni: string;
    phone: string;
    email?: string;
    insurance_name?: string;
    insurance_number?: string;
    notes?: string;
  }) => {
    return fetch('/api/appointments/book', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(bookingData)
    }).then(r => handleResponse<{ success: boolean; message: string; appointment: any }>(r));
  },

  lookupAppointments: (params: { ticket?: string; dni?: string }) => {
    const query = new URLSearchParams();
    if (params.ticket) query.set('ticket', params.ticket);
    if (params.dni) query.set('dni', params.dni);
    return fetch(`/api/appointments/lookup?${query.toString()}`).then(r => handleResponse<Appointment[]>(r));
  },

  getPatientByDni: (dni: string) => {
    const clean = dni.trim().replace(/[.\s-]/g, '');
    return fetch(`/api/patients/by-dni/${clean}`).then(r => handleResponse<{
      exists: boolean;
      patient?: {
        id: number;
        dni: string;
        firstName: string;
        lastName: string;
        phone: string;
        email: string;
        insuranceName: string;
        insuranceNumber: string;
        notes: string;
      };
    }>(r));
  },

  cancelAppointment: (ticket_code: string, dni: string, reason?: string) => {
    return fetch('/api/appointments/cancel', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ticket_code, dni, reason })
    }).then(r => handleResponse<{ success: boolean; message: string }>(r));
  },

  getQrCode: (text?: string) => {
    const url = text ? `/api/qr?text=${encodeURIComponent(text)}` : '/api/qr';
    return fetch(url).then(r => handleResponse<{ qr: string }>(r));
  },

  // Admin
  adminLogin: (username: string, password: string) => {
    return fetch('/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password })
    }).then(r => handleResponse<{ token: string; user: AdminUser }>(r));
  },

  adminMe: () => {
    const token = authStorage.getToken();
    return fetch('/api/admin/me', {
      headers: { Authorization: `Bearer ${token}` }
    }).then(r => handleResponse<AdminUser>(r));
  },

  adminLogout: () => {
    const token = authStorage.getToken();
    return fetch('/api/admin/logout', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` }
    }).then(r => handleResponse<{ success: boolean }>(r)).finally(() => {
      authStorage.clearToken();
    });
  },

  getAdminDashboard: () => {
    const token = authStorage.getToken();
    return fetch('/api/admin/dashboard', {
      headers: { Authorization: `Bearer ${token}` }
    }).then(r => handleResponse<any>(r));
  },

  getAdminAppointments: (filters: { date?: string; doctor_id?: string; specialty_id?: string; status?: string; search?: string }) => {
    const token = authStorage.getToken();
    const query = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => {
      if (v) query.set(k, v);
    });
    return fetch(`/api/admin/appointments?${query.toString()}`, {
      headers: { Authorization: `Bearer ${token}` }
    }).then(r => handleResponse<Appointment[]>(r));
  },

  updateAppointmentStatus: (id: number, status: string, cancellation_reason?: string) => {
    const token = authStorage.getToken();
    return fetch(`/api/admin/appointments/${id}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({ status, cancellation_reason })
    }).then(r => handleResponse<{ success: boolean; message: string }>(r));
  },

  getAdminDoctors: () => {
    const token = authStorage.getToken();
    return fetch('/api/admin/doctors', {
      headers: { Authorization: `Bearer ${token}` }
    }).then(r => handleResponse<Doctor[]>(r));
  },

  createDoctor: (data: any) => {
    const token = authStorage.getToken();
    return fetch('/api/admin/doctors', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify(data)
    }).then(r => handleResponse<{ success: boolean; id: number; message: string }>(r));
  },

  updateDoctor: (id: number, data: any) => {
    const token = authStorage.getToken();
    return fetch(`/api/admin/doctors/${id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify(data)
    }).then(r => handleResponse<{ success: boolean; message: string }>(r));
  },

  deleteDoctor: (id: number) => {
    const token = authStorage.getToken();
    return fetch(`/api/admin/doctors/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` }
    }).then(r => handleResponse<{ success: boolean; message: string }>(r));
  },

  toggleDoctorStatus: (id: number, status: 'active' | 'suspended') => {
    const token = authStorage.getToken();
    return fetch(`/api/admin/doctors/${id}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({ status })
    }).then(r => handleResponse<{ success: boolean; message: string }>(r));
  },

  getAdminSpecialties: () => {
    const token = authStorage.getToken();
    return fetch('/api/admin/specialties', {
      headers: { Authorization: `Bearer ${token}` }
    }).then(r => handleResponse<Specialty[]>(r));
  },

  createSpecialty: (data: { name: string; description?: string }) => {
    const token = authStorage.getToken();
    return fetch('/api/admin/specialties', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify(data)
    }).then(r => handleResponse<{ success: boolean; id: number; message: string }>(r));
  },

  updateSpecialty: (id: number, data: { name: string; description?: string; active?: boolean }) => {
    const token = authStorage.getToken();
    return fetch(`/api/admin/specialties/${id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify(data)
    }).then(r => handleResponse<{ success: boolean; message: string }>(r));
  },

  getBlocks: () => {
    const token = authStorage.getToken();
    return fetch('/api/admin/blocks', {
      headers: { Authorization: `Bearer ${token}` }
    }).then(r => handleResponse<DateBlock[]>(r));
  },

  createBlock: (data: { doctor_id: number | null; start_date: string; end_date: string; reason: string }) => {
    const token = authStorage.getToken();
    return fetch('/api/admin/blocks', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify(data)
    }).then(r => handleResponse<{ success: boolean; id: number; message: string }>(r));
  },

  deleteBlock: (id: number) => {
    const token = authStorage.getToken();
    return fetch(`/api/admin/blocks/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` }
    }).then(r => handleResponse<{ success: boolean; message: string }>(r));
  },

  getOverrides: (doctorId?: number) => {
    const token = authStorage.getToken();
    const url = doctorId ? `/api/admin/overrides?doctor_id=${doctorId}` : '/api/admin/overrides';
    return fetch(url, {
      headers: { Authorization: `Bearer ${token}` }
    }).then(r => handleResponse<any[]>(r));
  },

  createOverride: (data: { doctor_id: number; date: string; custom_quota: number; reason?: string }) => {
    const token = authStorage.getToken();
    return fetch('/api/admin/overrides', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify(data)
    }).then(r => handleResponse<{ success: boolean; message: string }>(r));
  },

  getAuditLogs: () => {
    const token = authStorage.getToken();
    return fetch('/api/admin/audit', {
      headers: { Authorization: `Bearer ${token}` }
    }).then(r => handleResponse<AuditLog[]>(r));
  },

  changePassword: (current_password: string, new_password: string) => {
    const token = authStorage.getToken();
    return fetch('/api/admin/users/password', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({ current_password, new_password })
    }).then(r => handleResponse<{ success: boolean; message: string }>(r));
  },

  // Clinical history & Health Records (Ley 25.326 y 26.529)
  searchPatients: (q: string) => {
    const token = authStorage.getToken();
    return fetch(`/api/admin/patients/search?q=${encodeURIComponent(q)}`, {
      headers: { Authorization: `Bearer ${token}` }
    }).then(r => handleResponse<any[]>(r));
  },

  accessPatientHealthRecord: (patientId: number, data: { access_reason: string; consent_verified: boolean }) => {
    const token = authStorage.getToken();
    return fetch(`/api/admin/patients/${patientId}/health-records/access`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify(data)
    }).then(r => handleResponse<any>(r));
  },

  updatePatientHealthRecord: (patientId: number, data: any) => {
    const token = authStorage.getToken();
    return fetch(`/api/admin/patients/${patientId}/health-records`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify(data)
    }).then(r => handleResponse<{ success: boolean; message: string; health_record: any }>(r));
  },

  addClinicalNote: (patientId: number, data: any) => {
    const token = authStorage.getToken();
    return fetch(`/api/admin/patients/${patientId}/clinical-notes`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify(data)
    }).then(r => handleResponse<{ success: boolean; message: string; note: any }>(r));
  }
};
