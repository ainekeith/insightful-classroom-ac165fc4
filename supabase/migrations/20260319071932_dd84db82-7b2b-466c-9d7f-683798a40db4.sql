
CREATE TABLE public.classrooms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  department text,
  building text,
  room_number text,
  capacity integer,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.classrooms ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow public read on classrooms" ON public.classrooms FOR SELECT TO public USING (true);
CREATE POLICY "Allow public insert on classrooms" ON public.classrooms FOR INSERT TO public WITH CHECK (true);
CREATE POLICY "Allow public update on classrooms" ON public.classrooms FOR UPDATE TO public USING (true);
CREATE POLICY "Allow public delete on classrooms" ON public.classrooms FOR DELETE TO public USING (true);

ALTER TABLE public.sessions ADD COLUMN classroom_id uuid REFERENCES public.classrooms(id) ON DELETE SET NULL;

CREATE TRIGGER update_classrooms_updated_at
  BEFORE UPDATE ON public.classrooms
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
