-- These fictional examples use real hospital names. Create an admin account before importing.
INSERT INTO blood_requests (user_id, blood_type, hospital, area, units, is_demo)
SELECT owner.id, sample.blood_type, sample.hospital, 'Beirut', sample.units, 1
FROM (SELECT id FROM users WHERE role = 'admin' ORDER BY id LIMIT 1) AS owner
CROSS JOIN (
  SELECT 6 AS position, 'A-' AS blood_type, 'Saint George Hospital University Medical Center' AS hospital, 2 AS units
  UNION ALL SELECT 5, 'O+', 'American University of Beirut Medical Center', 4
  UNION ALL SELECT 4, 'AB+', 'Hôtel-Dieu de France', 2
  UNION ALL SELECT 3, 'B+', 'Saint George Hospital University Medical Center', 1
  UNION ALL SELECT 2, 'O-', 'Hôtel-Dieu de France', 3
  UNION ALL SELECT 1, 'A+', 'American University of Beirut Medical Center', 2
) AS sample
WHERE NOT EXISTS (
  SELECT 1 FROM blood_requests AS existing
  WHERE existing.is_demo = 1 AND existing.blood_type = sample.blood_type
    AND existing.hospital = sample.hospital AND existing.area = 'Beirut' AND existing.units = sample.units
)
ORDER BY sample.position DESC;
