ALTER TABLE "calendar_event" ADD COLUMN "recurrence" text;--> statement-breakpoint
ALTER TABLE "calendar_event" ADD COLUMN "exdates" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "calendar_event" ADD COLUMN "reminder_minutes" integer;