-- Four live work photos attached to each check-in and check-out punch.
ALTER TABLE punches
  ADD COLUMN work_photo_paths JSON NULL AFTER photo_path;
