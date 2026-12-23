import { z } from "zod";

const optionalText = (max: number) => z.string().trim().max(max).default("");

export const registerPatientSchema = z.object({
  fullName: z.string().trim().min(2, "Enter the patient's full name").max(120),
  email: z.string().trim().toLowerCase().email("Enter a valid email address").max(255),
  password: z.string().min(8, "The temporary password needs at least 8 characters").max(72),
  dateOfBirth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().default(null),
  sex: optionalText(20),
  phone: optionalText(40),
  bloodGroup: optionalText(10),
  allergies: optionalText(1000),
  chronicConditions: optionalText(1000),
  medicalHistory: optionalText(5000),
  diagnosis: optionalText(1000),
  emergencyContact: optionalText(300),
});
