// Towns and mine sites with approximate road distance from Windhoek in km, and a default
// single-room overnight rate in N$. Distances are rounded estimates for quoting; each one can
// be changed on the Field service tab. Gravel roads are noted because they are slower.
export const TOWNS=[
["Windhoek",0,0,"Khomas"],["Dordabis",90,1100,"Khomas"],["Rehoboth",87,1000,"Hardap"],["Kalkrand",180,1000,"Hardap"],["Mariental",270,1100,"Hardap"],["Maltahöhe",380,1100,"Hardap",1],["Gochas",360,1000,"Hardap",1],["Aranos",380,1000,"Hardap"],
["Keetmanshoop",500,1150,"//Karas"],["Bethanie",620,1000,"//Karas"],["Aus",715,1150,"//Karas"],["Lüderitz",840,1400,"//Karas"],["Rosh Pinah (Skorpion, Rosh Pinah mine)",880,1300,"//Karas"],["Oranjemund",980,1400,"//Karas"],["Karasburg",700,1100,"//Karas"],["Noordoewer",800,1200,"//Karas"],["Ariamsvlei",790,1000,"//Karas"],
["Okahandja",70,1000,"Otjozondjupa"],["Otjiwarongo",250,1100,"Otjozondjupa"],["Okakarara",300,1000,"Otjozondjupa"],["Otavi (Ohorongo)",360,1100,"Otjozondjupa"],["Grootfontein",455,1100,"Otjozondjupa"],["Otjikoto mine (B2Gold)",310,1100,"Otjozondjupa"],
["Tsumeb (Tschudi mine)",430,1150,"Oshikoto"],["Kombat",400,1000,"Otjozondjupa"],["Omuthiya",510,1000,"Oshikoto"],["Ondangwa",680,1150,"Oshana"],["Oshakati",710,1200,"Oshana"],["Ongwediva",705,1200,"Oshana"],["Oshikango (Helao Nafidi)",740,1100,"Ohangwena"],["Eenhana",760,1000,"Ohangwena"],["Outapi",800,1000,"Omusati"],["Ruacana",850,1100,"Omusati"],
["Outjo",320,1100,"Kunene"],["Kamanjab",480,1100,"Kunene"],["Khorixas",450,1000,"Kunene",1],["Opuwo",720,1150,"Kunene"],
["Karibib (Navachab mine)",175,1100,"Erongo"],["Usakos",205,1000,"Erongo"],["Omaruru",240,1100,"Erongo"],["Uis",360,1100,"Erongo",1],["Arandis (Rössing, Husab)",340,1300,"Erongo"],["Swakopmund",360,1400,"Erongo"],["Walvis Bay",395,1400,"Erongo"],["Henties Bay",430,1300,"Erongo"],["Langer Heinrich mine",400,1300,"Erongo",1],
["Gobabis",205,1100,"Omaheke"],["Witvlei",150,1000,"Omaheke"],["Leonardville",290,1000,"Omaheke",1],["Buitepos",320,1000,"Omaheke"],
["Rundu",700,1200,"Kavango East"],["Nkurenkuru",830,1000,"Kavango West"],["Divundu",910,1200,"Kavango East"],["Katima Mulilo",1210,1400,"Zambezi"],["Tsumkwe",740,1100,"Otjozondjupa",1]];
export const GRADES=[["Assistant or apprentice",12000],["Field service technician",28000],["Senior technician",42000],["Specialist (electronics, hydraulics, PLC)",50000]];
export const DUTIES=[
["Breakdown call-outs","Travel to the customer, find the fault with diagnostic software and the service manual, repair it, test and hand back."],
["Scheduled services","Do 250, 500, 1000 and 2000 hour services to the maker's schedule, take oil samples and record readings."],
["Pre-delivery and commissioning","Check new machines before handover, set them up, update software and record serial numbers and settings."],
["Warranty work","Find the cause, take photos and readings, keep failed parts and write the warranty claim the same day."],
["Component change-outs","Plan and do engine, transmission, final drive and pump changes, with lifting plans and permits."],
["Inspections and condition reports","Walk-around and in-depth inspections, wear measurements, undercarriage and tyre reports, with clear repair advice and costs."],
["Operator training","Show operators daily checks, safe use and how to report faults early."],
["Customer reporting","Leave a signed service report on site: hours worked, travel, parts used, findings and what still needs doing."]];
export const KIT=["Valid driver's licence and site inductions done","PPE: hard hat, boots, glasses, gloves, hearing protection, reflective vest","Lock-out kit: personal lock, tag and isolation equipment","Laptop with diagnostic software and adaptors charged","Hand and power tools, torque wrench and multimeter","Service manuals and parts books for the machines","Oil sample bottles, labels and pump","Fire extinguisher and first aid kit in the vehicle","Spare wheel, tow strap, water and food for long gravel trips","Job card or service report and customer's order number"];
