-- Per-employee wage rates (INR).
ALTER TABLE users
  ADD COLUMN daily_wage    DECIMAL(10, 2) NOT NULL DEFAULT 0.00 AFTER shift_id,
  ADD COLUMN overtime_rate DECIMAL(10, 2) NOT NULL DEFAULT 0.00 AFTER daily_wage,
  ADD COLUMN half_day_rate DECIMAL(10, 2) NOT NULL DEFAULT 0.00 AFTER overtime_rate;
