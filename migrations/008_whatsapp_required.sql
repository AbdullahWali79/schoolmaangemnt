-- The forms now need a WhatsApp number instead of the father's mobile. Families saved before keep the number they have.
ALTER TABLE families ALTER COLUMN father_phone DROP NOT NULL;
ALTER TABLE families ADD CONSTRAINT families_number_check CHECK (whatsapp IS NOT NULL OR father_phone IS NOT NULL);
