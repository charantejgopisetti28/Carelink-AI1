import { useState, type FormEvent, type ReactNode } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { PasswordInput } from "@/components/password-input";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { registerPatientSchema } from "@/lib/care-schemas";
import { deletePatient, registerPatient } from "@/lib/care.functions";
import { dateOrNull, str } from "@/lib/form";
import type { Patient } from "@/lib/patient-data";

function PatientFields({ patient }: { patient?: Patient }) {
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="dateOfBirth">Date of birth</Label>
          <Input id="dateOfBirth" name="dateOfBirth" type="date" defaultValue={patient?.date_of_birth ?? ""} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="sex">Sex</Label>
          <Select name="sex" defaultValue={patient?.sex ?? "unspecified"}>
            <SelectTrigger id="sex">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="unspecified">Not specified</SelectItem>
              <SelectItem value="female">Female</SelectItem>
              <SelectItem value="male">Male</SelectItem>
              <SelectItem value="other">Other</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="phone">Phone</Label>
          <Input id="phone" name="phone" maxLength={40} defaultValue={patient?.phone ?? ""} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="bloodGroup">Blood group</Label>
          <Input id="bloodGroup" name="bloodGroup" maxLength={10} placeholder="e.g. O+" defaultValue={patient?.blood_group ?? ""} />
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="diagnosis">Diagnosis</Label>
        <Input id="diagnosis" name="diagnosis" maxLength={1000} defaultValue={patient?.diagnosis ?? ""} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="chronicConditions">Chronic conditions</Label>
        <Input id="chronicConditions" name="chronicConditions" maxLength={1000} defaultValue={patient?.chronic_conditions ?? ""} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="allergies">Allergies</Label>
        <Input id="allergies" name="allergies" maxLength={1000} defaultValue={patient?.allergies ?? ""} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="medicalHistory">Medical history</Label>
        <Textarea id="medicalHistory" name="medicalHistory" rows={4} maxLength={5000} defaultValue={patient?.medical_history ?? ""} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="emergencyContact">Emergency contact</Label>
        <Input id="emergencyContact" name="emergencyContact" maxLength={300} defaultValue={patient?.emergency_contact ?? ""} />
      </div>
    </>
  );
}

function readCommon(form: FormData) {
  const sex = str(form, "sex");
  return {
    dateOfBirth: dateOrNull(form, "dateOfBirth"),
    sex: sex === "unspecified" ? "" : sex,
    phone: str(form, "phone"),
    bloodGroup: str(form, "bloodGroup"),
    allergies: str(form, "allergies"),
    chronicConditions: str(form, "chronicConditions"),
    medicalHistory: str(form, "medicalHistory"),
    diagnosis: str(form, "diagnosis"),
    emergencyContact: str(form, "emergencyContact"),
  };
}

export function RegisterPatientDialog({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const register = useServerFn(registerPatient);
  const mutation = useMutation({
    mutationFn: register,
    onSuccess: async (res) => {
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      await queryClient.invalidateQueries({ queryKey: ["patients"] });
      toast.success("Patient registered. Share the email and temporary password with them.");
      setOpen(false);
      void navigate({ to: "/doctor/patients/$patientId", params: { patientId: res.patientId }, search: { tab: "plan" } });
    },
    onError: () => toast.error("The patient could not be registered. Please try again."),
  });

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const parsed = registerPatientSchema.safeParse({
      fullName: str(form, "fullName"),
      email: str(form, "email"),
      password: String(form.get("password") ?? ""),
      ...readCommon(form),
    });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Check the form and try again.");
      return;
    }
    mutation.mutate({ data: parsed.data });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Register a patient</DialogTitle>
          <DialogDescription>
            This creates the patient's record and their sign-in. Give them the email and temporary password you enter here.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="fullName">Full name</Label>
            <Input id="fullName" name="fullName" required maxLength={120} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="email">Patient's email</Label>
              <Input id="email" name="email" type="email" required maxLength={255} autoComplete="off" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="password">Temporary password</Label>
              <PasswordInput id="password" name="password" required minLength={8} maxLength={72} autoComplete="off" />
            </div>
          </div>
          <PatientFields />
          <DialogFooter>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? "Registering…" : "Register patient"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function EditPatientDialog({ patient, children }: { patient: Patient; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: async (form: FormData) => {
      const fullName = str(form, "fullName");
      if (fullName.length < 2) throw new Error("Enter the patient's full name.");
      const c = readCommon(form);
      const { error } = await supabase
        .from("patients")
        .update({
          full_name: fullName,
          date_of_birth: c.dateOfBirth,
          sex: c.sex || null,
          phone: c.phone || null,
          blood_group: c.bloodGroup || null,
          allergies: c.allergies,
          chronic_conditions: c.chronicConditions,
          medical_history: c.medicalHistory,
          diagnosis: c.diagnosis,
          emergency_contact: c.emergencyContact,
        })
        .eq("id", patient.id);
      if (error) throw new Error("The changes could not be saved.");
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["bundle", patient.id] }),
        queryClient.invalidateQueries({ queryKey: ["patients"] }),
      ]);
      toast.success("Patient record updated.");
      setOpen(false);
    },
    onError: (e) => toast.error(e.message),
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Edit patient record</DialogTitle>
          <DialogDescription>Update personal details and medical history.</DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            mutation.mutate(new FormData(e.currentTarget));
          }}
          className="space-y-4"
        >
          <div className="space-y-1.5">
            <Label htmlFor="fullName">Full name</Label>
            <Input id="fullName" name="fullName" required maxLength={120} defaultValue={patient.full_name} />
          </div>
          <PatientFields patient={patient} />
          <DialogFooter>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? "Saving…" : "Save changes"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function DeletePatientDialog({ patient, children }: { patient: Patient; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const remove = useServerFn(deletePatient);
  const mutation = useMutation({
    mutationFn: remove,
    onSuccess: async (res) => {
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      setOpen(false);
      await navigate({ to: "/doctor" });
      queryClient.removeQueries({ queryKey: ["bundle", patient.id] });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["patients"] }),
        queryClient.invalidateQueries({ queryKey: ["reports"] }),
      ]);
      toast.success(`${patient.full_name} and all their data were deleted.`);
    },
    onError: () => toast.error("The patient could not be deleted. Please try again."),
  });

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger asChild>{children}</AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete {patient.full_name}?</AlertDialogTitle>
          <AlertDialogDescription>
            This permanently deletes the patient's record, care plans, prescriptions, daily entries, measurements and
            reports, and removes their sign-in. It cannot be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={mutation.isPending}>Cancel</AlertDialogCancel>
          <Button variant="destructive" disabled={mutation.isPending} onClick={() => mutation.mutate({ data: { patientId: patient.id } })}>
            {mutation.isPending ? "Deleting…" : "Delete patient and all data"}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
