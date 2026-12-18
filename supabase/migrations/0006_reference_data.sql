-- Miloma 0006: starter reference content for the Disease guide, Schemes, Nutrition guide and Vet helplines.
-- Run AFTER 0005. Re-running is safe (conflicts are skipped).
--
-- IMPORTANT: this is general guidance written for this project, NOT veterinary or legal advice.
-- Treatment text is deliberately generic: a vet must examine the animal and prescribe medicines.
-- Government schemes change often (names, limits, deadlines). Each card links to the official site;
-- please check the current rules there and edit/replace rows here as needed.

-- ---------------------------------------------------------------- diseases
insert into public.diseases (slug, name, name_ta, category, severity, is_notifiable, description, symptoms, prevention, treatment, vaccination, recovery_days) values
('fmd', 'Foot and Mouth Disease (FMD)', 'கோமாரி நோய்', 'viral', 'critical', true,
 'Highly contagious viral disease of cattle and buffalo. Causes a sharp fall in milk and heavy loss of condition.',
 array['High fever','Blisters on tongue, gums and between the hooves','Drooling and smacking of lips','Lameness','Sudden fall in milk yield'],
 array['Vaccinate on schedule','Isolate sick animals at once','Disinfect shed, feeders and footwear','Do not share equipment or fodder with other herds'],
 'Call the veterinarian immediately. Care is supportive: soft feed, clean water, washing mouth and hooves with a mild antiseptic as advised by the vet. Prevent secondary infection under vet guidance.',
 'Regular vaccination, usually every 6 months (free under the national control programme in many districts)', '2 to 4 weeks'),
('hs', 'Haemorrhagic Septicaemia (HS)', 'தொண்டை அடைப்பான்', 'bacterial', 'critical', true,
 'Acute bacterial disease, most common in the rainy season, especially in buffalo. Can kill within 24 hours.',
 array['Sudden high fever','Swelling of throat and neck','Difficulty breathing, noisy breathing','Drooling','Sudden death in severe cases'],
 array['Vaccinate before the monsoon','Avoid stress and overcrowding','Keep sheds dry and clean','Isolate sick animals'],
 'Emergency. Call the vet at once; early antibiotic treatment prescribed by the vet can save the animal.',
 'Annual vaccination before the monsoon', '1 to 2 weeks if treated early'),
('bq', 'Black Quarter (BQ)', 'சப்பை நோய்', 'bacterial', 'critical', true,
 'Bacterial disease mostly of young cattle (6 months to 2 years) in good condition, causing swelling in the heavy muscles.',
 array['High fever','Hot painful swelling on thigh, shoulder or hip','Crackling feel of the swelling under the skin','Lameness','Sudden death'],
 array['Annual vaccination of young stock','Safe disposal of carcasses (deep burial, do not open the carcass)','Avoid grazing on contaminated pastures'],
 'Emergency. Call the vet at once. Do not cut open the swelling or the dead animal.',
 'Annual vaccination, often given with the HS vaccine', 'Often fatal without very early treatment'),
('brucellosis', 'Brucellosis', 'புருசெல்லோசிஸ் (கருச்சிதைவு நோய்)', 'bacterial', 'critical', true,
 'Bacterial disease causing abortion in late pregnancy. It can spread to humans through raw milk and birth fluids.',
 array['Abortion in the last third of pregnancy','Retained placenta','Weak calves','Reduced milk and fertility','Swollen joints in some animals'],
 array['Vaccinate female calves once','Test breeding animals before buying','Handle aborted material with gloves; bury it','Boil milk before drinking; keep aborting cows isolated'],
 'No practical cure in cattle. Confirm by blood test with a vet, isolate and follow the vet and animal husbandry department advice. People handling birth material should use gloves.',
 'Single calfhood vaccination of female calves (4 to 8 months) under the national programme', 'Herd control takes years'),
('lsd', 'Lumpy Skin Disease (LSD)', 'தோல் கழலை நோய்', 'viral', 'critical', true,
 'Viral disease spread mainly by biting flies, mosquitoes and ticks. Causes skin nodules and a big drop in milk.',
 array['Fever','Firm round lumps (2 to 5 cm) on skin all over the body','Swollen lymph nodes','Watery discharge from eyes and nose','Swollen legs, reluctance to move','Drop in milk'],
 array['Vaccinate as advised by the animal husbandry department','Control flies, mosquitoes and ticks','Isolate sick animals and restrict movement','Do not buy animals from affected areas'],
 'Call the vet. Supportive care: soft feed, plenty of water, wound care to stop flies and infection. Antibiotics only if the vet prescribes.',
 'Vaccination as recommended by your state animal husbandry department', '3 to 6 weeks; milk may take months to recover'),
('mastitis', 'Mastitis', 'மடிவீக்க நோய்', 'bacterial', 'warning', false,
 'Infection of the udder. The most common and costly disease of dairy cows.',
 array['Hot, hard, swollen or painful quarter','Clots, flakes or watery milk','Blood or pus in milk','Fever and dullness in severe cases','Cow kicks when the udder is touched'],
 array['Wash and dry teats before milking','Dip or wipe teats after milking','Keep the lying area clean and dry','Milk infected cows last','Milking machine or hand-milking hygiene','Regular California Mastitis Test (CMT)'],
 'Strip the affected quarter often and call the vet. Treatment depends on the germ and is prescribed by the vet. Observe the milk withdrawal period after any medicine.',
 'No vaccine in routine use', '1 to 2 weeks; chronic cases may lose the quarter'),
('milk_fever', 'Milk Fever (Hypocalcaemia)', 'பால் காய்ச்சல்', 'metabolic', 'critical', false,
 'Sudden low blood calcium around calving, mostly in high-yielding cows. It is not an infection and has no real fever.',
 array['Restlessness and shaking just after calving','Cold ears and legs','Unable to stand, lying with head turned to the flank','Dry muzzle, slow heartbeat','Bloat in later stages'],
 array['Balanced mineral feeding in the dry period','Avoid overfeeding calcium before calving','Give good-quality hay in the dry period','Ask the vet about a preventive calcium programme'],
 'Emergency. A vet should give calcium by injection immediately. Keep the cow upright on her chest, not on her side.',
 'Not applicable', 'Good response within hours if treated early'),
('ketosis', 'Ketosis', 'கீட்டோசிஸ்', 'metabolic', 'warning', false,
 'Energy shortage in early lactation. The cow burns body fat and ketones build up.',
 array['Reduced appetite, mainly for concentrate','Weight loss and falling milk','Sweet or acetone smell in breath or milk','Dull, sometimes nervous behaviour'],
 array['Avoid fat cows at calving','Raise energy in the ration slowly after calving','Do not let feed stock run out','Gradual feed changes'],
 'Needs vet confirmation (urine or milk ketone test). Treatment is prescribed by the vet and usually includes an energy source.',
 'Not applicable', '1 to 2 weeks'),
('bloat', 'Bloat', 'வயிறு உப்புசம்', 'digestive', 'critical', false,
 'Gas collecting in the rumen, often after eating wet legumes, lush fodder or too much grain.',
 array['Swelling on the left side of the abdomen','Distress, kicking at the belly','Difficulty breathing','Drooling and grunting','Collapse in severe cases'],
 array['Do not graze hungry cattle on wet legumes','Wilt lush fodder before feeding','Feed some dry fodder before green fodder','Change feeds gradually'],
 'Emergency. Keep the animal standing and walking gently and call the vet urgently. Do not force liquids into an animal in distress.',
 'Not applicable', 'Hours to days'),
('theileriosis', 'Theileriosis (Tick fever)', 'தைலேரியா (உண்ணி காய்ச்சல்)', 'parasitic', 'warning', false,
 'Blood parasite spread by ticks. Common in crossbred and exotic cattle.',
 array['High fever that does not respond to routine treatment','Swollen lymph nodes in front of the shoulder','Pale or yellow gums','Loss of appetite and milk','Weakness'],
 array['Tick control in animals and sheds','Regular spraying as advised by the vet','Check animals for ticks every week','Ask the vet about vaccination where available'],
 'Needs blood smear confirmation and specific treatment prescribed by the vet. Early treatment matters.',
 'Vaccine availability is limited; ask your vet or animal husbandry department', '2 to 4 weeks'),
('foot_rot', 'Foot Rot and Lameness', 'கால் அழுகல்', 'bacterial', 'info', false,
 'Painful infection between the claws, often in wet, muddy yards.',
 array['Sudden lameness','Swelling and heat above the hoof','Foul smell from the foot','Fever in some animals','Reduced feeding and milk'],
 array['Keep floors and yards dry','Foot bath or regular hoof trimming','Remove sharp stones and mud','Do not let animals stand in slurry'],
 'Clean and dry the foot, and call the vet for medicines. Lameness that does not improve in 2 to 3 days needs an examination.',
 'No vaccine', '1 to 3 weeks'),
('anthrax', 'Anthrax', 'ஆந்தராக்ஸ்', 'bacterial', 'critical', true,
 'Serious bacterial disease that spreads to humans. Sudden death with bleeding from body openings.',
 array['Sudden death','Dark blood from nose, mouth or anus that does not clot','No stiffening of the body after death','High fever in animals found sick'],
 array['Annual vaccination in known anthrax areas','Never open a carcass','Deep burial with lime or burning, under official guidance','Avoid contact with sick animals'],
 'Do NOT open the carcass. Report to the veterinary officer immediately; people exposed need urgent medical advice.',
 'Annual vaccination in endemic areas', 'Not applicable')
on conflict (slug) do nothing;

-- ---------------------------------------------------------------- government schemes
-- Names and amounts change; keep the text general and always confirm on the official site.
insert into public.govt_schemes (slug, title, ministry, state, category, description, benefits, eligibility, documents, apply_url) values
('nadcp', 'National Animal Disease Control Programme (NADCP)', 'Department of Animal Husbandry and Dairying (DAHD)', 'Central', 'livestock',
 'Nationwide programme for vaccinating cattle, buffalo, sheep, goats and pigs against FMD, and calves against brucellosis.',
 'Free vaccination camps at the doorstep; ear tag identification of vaccinated animals.',
 array['Livestock owner','Animals must be tagged during vaccination','Contact your local veterinary officer for camp dates'],
 array['Aadhaar or ID of owner','Farm or village details'], 'https://dahd.gov.in/'),
('rgm', 'Rashtriya Gokul Mission', 'Department of Animal Husbandry and Dairying (DAHD)', 'Central', 'breed_improvement',
 'Supports breed improvement, conservation of indigenous breeds and artificial insemination services.',
 'Support for quality semen, AI services, and indigenous breed development; check the current components on the official site.',
 array['Dairy farmers and breeders','Often delivered through state livestock development boards'],
 array['Aadhaar or ID of owner','Animal details'], 'https://dahd.gov.in/'),
('ahidf', 'Animal Husbandry Infrastructure Development Fund (AHIDF)', 'Department of Animal Husbandry and Dairying (DAHD)', 'Central', 'infrastructure',
 'Incentive for investments in dairy processing, value addition and cattle feed plants.',
 'Interest subvention on eligible loans from banks; check the latest rate, limits and validity on the official site.',
 array['Individual entrepreneurs, FPOs, MSMEs and companies','Project report is required'],
 array['Detailed project report','Bank loan sanction','Identity and address proof'], 'https://ahidf.udyamimitra.in/'),
('kcc_ah', 'Kisan Credit Card for animal husbandry', 'Ministry of Agriculture and banks', 'Central', 'credit',
 'Working-capital credit for dairy farmers for feed, medicine and other running costs.',
 'Short-term credit at a concessional interest rate, with interest subvention for prompt repayment. Check the current limit and rate with your bank.',
 array['Dairy farmers and livestock owners','Apply at a bank, cooperative or Common Service Centre'],
 array['Identity and address proof','Land or lease document if any','Livestock details'], 'https://www.myscheme.gov.in/'),
('livestock_insurance', 'Livestock insurance', 'Department of Animal Husbandry and Dairying (DAHD)', 'Central', 'insurance',
 'Insurance cover for cattle and buffalo against death due to disease, accident or natural calamity, with part of the premium subsidised.',
 'Compensation to the farmer if an insured animal dies; premium subsidy depends on the category. Check current rules locally.',
 array['Healthy animals, with ear tag','Veterinary health certificate','Apply through the local animal husbandry office or insurer'],
 array['Ear tag number','Health certificate','Identity proof'], 'https://www.myscheme.gov.in/'),
('state_ah', 'State Animal Husbandry Department schemes', 'State Animal Husbandry Department', 'Tamil Nadu', 'financial_support',
 'State governments run their own schemes such as milch animal distribution, fodder development and veterinary services. These change frequently.',
 'Ask your nearest Veterinary Dispensary or Block Animal Husbandry office for schemes currently open.',
 array['Rules differ by scheme and by district'],
 array['Ration card or Aadhaar','Bank account details'], 'https://www.myscheme.gov.in/')
on conflict (slug) do nothing;

-- ---------------------------------------------------------------- nutrition guide
-- Indicative values for planning. Feeding should be adjusted by a vet or dairy extension officer for the actual animal.
insert into public.feed_guides (kind, key, data) values
('breed', 'Holstein Friesian', '{"dry_matter_kg_per_100kg_bw":3.5,"crude_protein_percent":16,"total_digestible_nutrients_percent":70,"calcium_g_per_day":90,"phosphorus_g_per_day":50,"notes":"High yielders need an energy dense ration and heat stress care. Feed small amounts of concentrate several times a day."}'),
('breed', 'Jersey', '{"dry_matter_kg_per_100kg_bw":3.2,"crude_protein_percent":16,"total_digestible_nutrients_percent":68,"calcium_g_per_day":80,"phosphorus_g_per_day":45,"notes":"Smaller body size but high milk fat. Watch for milk fever around calving."}'),
('breed', 'Gir', '{"dry_matter_kg_per_100kg_bw":2.6,"crude_protein_percent":14,"total_digestible_nutrients_percent":62,"calcium_g_per_day":60,"phosphorus_g_per_day":40,"notes":"Hardy indigenous breed that thrives on good quality roughage with moderate concentrate."}'),
('breed', 'Sahiwal', '{"dry_matter_kg_per_100kg_bw":2.7,"crude_protein_percent":14,"total_digestible_nutrients_percent":63,"calcium_g_per_day":65,"phosphorus_g_per_day":40,"notes":"Heat tolerant. Do not overfeed concentrate; give clean water at all times."}'),
('breed', 'Murrah Buffalo', '{"dry_matter_kg_per_100kg_bw":2.8,"crude_protein_percent":14,"total_digestible_nutrients_percent":64,"calcium_g_per_day":70,"phosphorus_g_per_day":45,"notes":"Buffaloes need plenty of water and wallowing or wetting in hot weather. They digest coarse fodder well."}'),
('breed', 'Generic / Other', '{"dry_matter_kg_per_100kg_bw":2.8,"crude_protein_percent":14,"total_digestible_nutrients_percent":64,"calcium_g_per_day":65,"phosphorus_g_per_day":42,"notes":"Use as a starting point and adjust to body condition and milk yield."}'),
('stage', 'lactating', '{"water_requirement_litres":"80 to 100 litres per day (more in summer)","sample_ration_per_day":{"Green fodder":"20 to 25 kg","Dry fodder":"4 to 5 kg","Concentrate":"1.5 to 2 kg for maintenance plus about 1 kg for every 2.5 litres of milk","Mineral mixture":"50 to 60 g"},"feeding_tips":["Split concentrate into at least two meals","Feed green fodder after milking","Introduce changes in feed over 7 to 10 days","Keep clean water in front of the cow all day"]}'),
('stage', 'dry', '{"water_requirement_litres":"40 to 50 litres per day","sample_ration_per_day":{"Green fodder":"15 to 20 kg","Dry fodder":"4 to 5 kg","Concentrate":"1 to 1.5 kg","Mineral mixture":"30 to 40 g"},"feeding_tips":["Dry period is usually about 60 days before calving","Avoid fattening the cow","Avoid very high calcium rations before calving","Move to a closer-up ration in the last 2 to 3 weeks as advised by the vet"]}'),
('stage', 'pregnant', '{"water_requirement_litres":"60 to 70 litres per day","sample_ration_per_day":{"Green fodder":"20 kg","Dry fodder":"5 kg","Concentrate":"2 kg in the last 2 months","Mineral mixture":"50 g"},"feeding_tips":["Feed extra energy and protein in the last two months","Provide a clean, dry calving area","Do not overfeed fat; keep body condition steady","Keep minerals available daily"]}'),
('stage', 'heifer', '{"water_requirement_litres":"30 to 40 litres per day","sample_ration_per_day":{"Green fodder":"10 to 15 kg","Dry fodder":"3 to 4 kg","Concentrate":"1 to 2 kg","Mineral mixture":"30 g"},"feeding_tips":["Target steady growth, not fast fattening","Breed when the heifer reaches the right weight and age for the breed","Deworm and vaccinate on schedule"]}'),
('stage', 'calf', '{"water_requirement_litres":"Fresh clean water from the first week","sample_ration_per_day":{"Colostrum":"First feed within 1 to 2 hours of birth","Milk":"About one tenth of body weight per day","Calf starter":"Start offering from 1 to 2 weeks and increase slowly","Green fodder":"Small amounts from about 3 weeks"},"feeding_tips":["Colostrum in the first hours is essential","Keep feeding buckets very clean","Wean slowly once the calf eats well on starter","Keep the calf warm and dry"]}'),
('fodder', 'calendar', '[{"season":"Summer (Mar to May)","crops":["Fodder sorghum","Cowpea","Perennial hybrid Napier grass","Azolla in shaded tanks"]},{"season":"Monsoon (Jun to Sep)","crops":["Maize fodder","Fodder sorghum","Hedge lucerne (agathi)","Desmanthus"]},{"season":"Post monsoon (Oct to Nov)","crops":["Maize","Cowpea","Perennial grasses","Sunhemp"]},{"season":"Winter (Dec to Feb)","crops":["Lucerne","Oats where suited","Perennial grasses","Silage or hay made from monsoon surplus"]}]')
on conflict (kind, key) do nothing;

-- ---------------------------------------------------------------- shared vet helplines (farm_id is null = visible to every farm)
-- Owners can add their own local clinic, dispensary and doctor contacts in the app.
insert into public.vet_centres (farm_id, name, kind, phone, address, hours, notes)
select null, v.name, v.kind, v.phone, v.address, v.hours, v.notes
from (values
  ('Mobile Veterinary Unit helpline', 'helpline', '1962', 'Government animal health helpline', 'Check local availability',
   'Toll-free number used by many state governments for the veterinary ambulance. Confirm that it is active in your district.'),
  ('Kisan Call Centre', 'helpline', '1800-180-1551', 'Government farmer helpline', 'Check current timings',
   'Agricultural advice in regional languages, including animal husbandry questions.')
) as v(name, kind, phone, address, hours, notes)
where not exists (select 1 from public.vet_centres x where x.farm_id is null and x.name = v.name);
