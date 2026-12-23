CREATE TABLE public.assistant_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  scope_patient_id uuid REFERENCES public.patients(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('user', 'assistant')),
  content text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX assistant_messages_user_created_idx ON public.assistant_messages (user_id, created_at);
CREATE INDEX assistant_messages_scope_patient_idx ON public.assistant_messages (scope_patient_id);
GRANT SELECT, INSERT, DELETE ON public.assistant_messages TO authenticated;
GRANT ALL ON public.assistant_messages TO service_role;
ALTER TABLE public.assistant_messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read own assistant messages" ON public.assistant_messages FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY "Users add own assistant messages" ON public.assistant_messages FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Users delete own assistant messages" ON public.assistant_messages FOR DELETE TO authenticated USING (user_id = (select auth.uid()));