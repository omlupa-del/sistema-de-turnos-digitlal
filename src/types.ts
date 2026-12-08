export interface Specialty {
  id: number;
  name: string;
  description?: string;
  active: number;
  active_doctors_count?: number;
  total_doctors?: number;
  active_doctors?: number;
}

export interface Schedule {
  id?: number;
  day_of_week: number; // 1=Lunes, 2=Martes... 6=Sábado
  start_time: string;
  end_time: string;
  room?: string;
}

export interface Doctor {
  id: number;
  specialty_id: number;
  specialty_name?: string;
  first_name: string;
  last_name: string;
  license_number: string;
  consultorio?: string;
  max_daily_quota: number; // default 20
  status: 'active' | 'full' | 'suspended';
  patient_instructions?: string;
  phone?: string;
  email?: string;
  schedules?: Schedule[];
}

export interface TimeSlot {
  time: string;
  is_available: boolean;
}

export interface DayAvailability {
  date: string;
  day_of_week: number;
  is_work_day: boolean;
  is_blocked: boolean;
  block_reason: string | null;
  max_quota: number;
  occupied_count: number;
  available_count: number;
  is_exhausted: boolean;
  is_available: boolean;
  time_slots?: TimeSlot[];
  schedule: {
    start_time: string;
    end_time: string;
    room: string;
  } | null;
}

export interface DoctorAvailabilityResponse {
  doctor: Doctor;
  is_suspended: boolean;
  status_message?: string;
  days: DayAvailability[];
  upcoming_available: DayAvailability[];
}

export interface Appointment {
  id: number;
  ticket_code: string;
  turn_number: number;
  appointment_date: string;
  time_slot?: string;
  status: 'confirmed' | 'waiting' | 'attended' | 'absent' | 'cancelled';
  cancellation_reason?: string;
  cancelled_at?: string;
  cancelled_by?: string;
  created_at: string;
  patient_id?: number;
  doctor_id?: number;
  doctor_first?: string;
  doctor_last?: string;
  license_number?: string;
  consultorio?: string;
  patient_instructions?: string;
  specialty_name?: string;
  patient_first?: string;
  patient_last?: string;
  dni?: string;
  phone?: string;
  email?: string;
  insurance_name?: string;
  start_time?: string;
  end_time?: string;
  room?: string;
  clinical_diagnosis?: string;
  clinical_treatment_plan?: string;
  clinical_reason?: string;
}

export interface AdminUser {
  id: number;
  username: string;
  full_name: string;
  role: string;
  last_login?: string;
}

export interface DateBlock {
  id: number;
  doctor_id: number | null;
  first_name?: string;
  last_name?: string;
  specialty_name?: string;
  start_date: string;
  end_date: string;
  reason: string;
  created_by?: string;
  created_at: string;
}

export interface AuditLog {
  id: number;
  user_action: string;
  performed_by: string;
  target_type: string;
  target_id: string | null;
  details: string;
  created_at: string;
}

export interface PatientHealthRecord {
  id?: number;
  patient_id: number;
  blood_type?: string;
  allergies?: string;
  chronic_conditions?: string;
  current_medication?: string;
  surgical_history?: string;
  family_history?: string;
  emergency_contact_name?: string;
  emergency_contact_phone?: string;
  updated_by?: string;
  updated_at?: string;
}

export interface ClinicalNote {
  id: number;
  patient_id: number;
  doctor_id?: number | null;
  appointment_id?: number | null;
  author_name: string;
  author_license?: string;
  specialty_name?: string;
  reason_for_visit?: string;
  clinical_notes: string;
  diagnosis?: string;
  treatment_plan?: string;
  created_at: string;
}

export interface PatientAccessLog {
  id: number;
  patient_id: number;
  patient_dni: string;
  accessed_by: string;
  user_role: string;
  access_reason: string;
  patient_consent_verified: number;
  accessed_at: string;
}

export interface PatientSearchResult {
  id: number;
  dni: string;
  first_name: string;
  last_name: string;
  phone: string;
  email?: string;
  insurance_name?: string;
  insurance_number?: string;
  notes?: string;
  created_at: string;
  total_appointments: number;
  active_appointments: number;
  last_appointment_date?: string;
}

export interface PatientFullRecord {
  patient: PatientSearchResult;
  health_record: PatientHealthRecord;
  appointments: Appointment[];
  clinical_notes: ClinicalNote[];
  access_logs: PatientAccessLog[];
  authorized_session: {
    accessed_by: string;
    user_role: string;
    access_reason: string;
    timestamp: string;
  };
}
