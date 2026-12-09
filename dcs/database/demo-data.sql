-- ============================================================================
-- OPTIONAL: DEMO VEHICLES (no photos) – for testing / showing the client only.
-- Run AFTER schema.sql. Every demo row says "DEMO LISTING" in its description.
-- REMOVE THEM BEFORE LAUNCH with the last line of this file.
-- ============================================================================
insert into public.vehicles
  (make, model, variant, year, price, mileage, engine_capacity, transmission, fuel_type, condition,
   body_type_id, color, drive_type, seats, description, features, availability, featured)
select v.make, v.model, v.variant, v.year, v.price, v.mileage, v.cc, v.trans, v.fuel, v.cond,
       (select id from public.vehicle_types where slug = v.type_slug), v.color, v.drive, v.seats,
       'DEMO LISTING – delete before launch. ' || v.make || ' ' || v.model || ' in good condition.',
       '["Air conditioning","Bluetooth","Power windows","Central locking"]'::jsonb,
       v.avail, v.feat
from (values
  ('Toyota','Hilux','2.4 GD-6 Raider',2019,28500,85000,2393,'manual','diesel','used','pickup','White','4WD',5,'available',true),
  ('Toyota','Fortuner','2.8 GD-6',2018,32900,96000,2755,'automatic','diesel','used','suv','Silver','4WD',7,'available',true),
  ('Mazda','CX-5','2.0 Active',2017,16800,72000,1998,'automatic','petrol','used','suv','Grey','2WD',5,'available',true),
  ('Honda','Fit','1.5 Hybrid',2016,7900,98000,1496,'automatic','hybrid','used','hatchback','Blue','2WD',5,'available',false),
  ('Toyota','Corolla','1.8 Prestige',2020,15400,41000,1798,'automatic','petrol','used','sedan','White','2WD',5,'reserved',false),
  ('Nissan','NP200','1.6 Base',2015,6500,120000,1598,'manual','petrol','used','pickup','White','2WD',2,'available',false),
  ('BMW','320i','M Sport',2018,21500,64000,1998,'automatic','petrol','used','sedan','Black','2WD',5,'sold',false),
  ('Toyota','Hiace','2.5 D-4D',2017,19800,150000,2494,'manual','diesel','used','van','White','2WD',14,'available',false)
) as v(make, model, variant, year, price, mileage, cc, trans, fuel, cond, type_slug, color, drive, seats, avail, feat);

-- TO REMOVE ALL DEMO VEHICLES, run this line:
-- delete from public.vehicles where description like 'DEMO LISTING%';
