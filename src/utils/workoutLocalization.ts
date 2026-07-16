import type { SupportedLanguageCode } from "../i18n";

type LanguageCopy = {
  routines: Record<string, string>;
  exercises: Record<string, { name: string; instructions: string }>;
  muscles: Record<string, string>;
  equipment: Record<string, string>;
  goals: Record<string, string>;
  difficulty: Record<string, string>;
  intensity: Record<string, string>;
  categories: Record<string, string>;
};

type SupportedOrFallback = SupportedLanguageCode | "en";

const english: LanguageCopy = {
  routines: {
    "routine-hiit-burn": "HIIT Burn",
    "routine-cardio-blast": "Cardio Blast",
    "routine-circuit-training": "Circuit Training",
    "routine-push-day": "Push Day",
    "routine-pull-day": "Pull Day",
    "routine-leg-day": "Leg Day",
    "routine-full-body": "Full Body",
    "routine-running-prep": "Running Prep",
    "routine-conditioning": "Conditioning"
  },
  exercises: {
    "ex-001": { name: "Push-ups", instructions: "Start in a strong plank, lower your chest toward the floor, then press back up." },
    "ex-002": { name: "Bodyweight Squats", instructions: "Stand tall, sit hips back and down, then drive through your heels to stand." },
    "ex-003": { name: "Jumping Jacks", instructions: "Jump feet wide while raising arms overhead, then return to center with rhythm." },
    "ex-004": { name: "Plank Hold", instructions: "Brace your core in a forearm plank and keep your hips level." },
    "ex-005": { name: "Mountain Climbers", instructions: "Drive knees toward your chest from a plank position while keeping shoulders stacked." },
    "ex-006": { name: "Reverse Lunges", instructions: "Step one foot back, lower both knees under control, then return to standing." },
    "ex-007": { name: "Burpees", instructions: "Squat, jump back to plank, return feet under you, then jump tall." },
    "ex-008": { name: "High Knees", instructions: "Run in place while lifting knees toward hip height." },
    "ex-009": { name: "Dumbbell Chest Press", instructions: "Press dumbbells from chest level until arms are straight, then lower with control." },
    "ex-010": { name: "Dumbbell Row", instructions: "Hinge forward, pull the weight toward your ribs, then lower slowly." },
    "ex-011": { name: "Romanian Deadlift", instructions: "Hinge at the hips with a flat back, feel the hamstrings load, then stand tall." },
    "ex-012": { name: "Shoulder Press", instructions: "Press weights from shoulder height overhead without arching your lower back." },
    "ex-013": { name: "Lat Pulldown", instructions: "Pull the bar toward your upper chest while keeping shoulders down and back." },
    "ex-014": { name: "Bicep Curls", instructions: "Curl weights toward your shoulders while keeping elbows close to your sides." },
    "ex-015": { name: "Triceps Rope Pushdown", instructions: "Press the rope down until elbows are straight, then return with control." },
    "ex-016": { name: "Goblet Squat", instructions: "Hold a weight at your chest, squat low, and keep your torso proud." },
    "ex-017": { name: "Leg Press", instructions: "Lower the sled until knees bend deeply, then press through your whole foot." },
    "ex-018": { name: "Glute Bridge", instructions: "Drive hips upward, squeeze glutes at the top, then lower slowly." },
    "ex-019": { name: "Calf Raises", instructions: "Rise onto the balls of your feet, pause, then lower with control." },
    "ex-020": { name: "Russian Twists", instructions: "Lean back slightly, brace your core, and rotate side to side." },
    "ex-021": { name: "Bicycle Crunches", instructions: "Alternate elbow to opposite knee while extending the other leg." },
    "ex-022": { name: "Kettlebell Swings", instructions: "Hinge the hips, snap them forward, and let the bell float to chest height." },
    "ex-023": { name: "Battle Ropes", instructions: "Create fast waves with the ropes while keeping knees soft and core braced." },
    "ex-024": { name: "Box Step-ups", instructions: "Step onto a box with control, drive through the lead foot, then step down." },
    "ex-025": { name: "Treadmill Intervals", instructions: "Alternate faster running bouts with easy recovery periods." },
    "ex-026": { name: "Dynamic Warmup", instructions: "Move through leg swings, arm circles, hip openers, and light skips." },
    "ex-027": { name: "Jump Rope", instructions: "Keep elbows close, turn the rope with wrists, and bounce lightly." },
    "ex-028": { name: "Bear Crawl", instructions: "Crawl forward with knees hovering close to the floor and hips steady." },
    "ex-029": { name: "Side Plank", instructions: "Stack feet or stagger them, lift hips, and keep your body in one long line." },
    "ex-030": { name: "Walking Lunges", instructions: "Step forward into a lunge, push through the front foot, and alternate legs." }
  },
  muscles: {
    arms: "arms",
    back: "back",
    biceps: "biceps",
    calves: "calves",
    cardio: "cardio",
    chest: "chest",
    core: "core",
    full_body: "full body",
    glutes: "glutes",
    hamstrings: "hamstrings",
    hip_flexors: "hip flexors",
    legs: "legs",
    mobility: "mobility",
    obliques: "obliques",
    quads: "quads",
    recovery: "recovery",
    shoulders: "shoulders",
    triceps: "triceps"
  },
  equipment: {
    battle_ropes: "battle ropes",
    bodyweight: "bodyweight",
    box: "box",
    cable_machine: "cable machine",
    dumbbell: "dumbbell",
    dumbbells: "dumbbells",
    kettlebell: "kettlebell",
    machine: "machine",
    treadmill: "treadmill"
  },
  goals: {
    all: "All",
    lose_fat: "Lose Fat",
    build_muscle: "Build Muscle",
    improve_endurance: "Endurance"
  },
  difficulty: {
    beginner: "Beginner",
    intermediate: "Intermediate",
    advanced: "Advanced",
    expert: "Expert"
  },
  intensity: {
    low: "Low",
    medium: "Medium",
    high: "High"
  },
  categories: {
    bodyOnly: "Body Only",
    cardio: "Cardio",
    strength: "Strength"
  }
};

const copies: Record<SupportedOrFallback, LanguageCopy> = {
  en: english,
  es: {
    ...english,
    routines: {
      "routine-hiit-burn": "Quema HIIT",
      "routine-cardio-blast": "Explosión cardio",
      "routine-circuit-training": "Entrenamiento en circuito",
      "routine-push-day": "Día de empuje",
      "routine-pull-day": "Día de tirón",
      "routine-leg-day": "Día de piernas",
      "routine-full-body": "Cuerpo completo",
      "routine-running-prep": "Preparación para correr",
      "routine-conditioning": "Acondicionamiento"
    },
    exercises: {
      "ex-001": { name: "Flexiones", instructions: "Empieza en una plancha firme, baja el pecho hacia el suelo y vuelve a empujar." },
      "ex-002": { name: "Sentadillas con peso corporal", instructions: "Ponte de pie, lleva las caderas atrás y abajo, y sube empujando con los talones." },
      "ex-003": { name: "Saltos de tijera", instructions: "Salta abriendo los pies mientras elevas los brazos y vuelve al centro con ritmo." },
      "ex-004": { name: "Plancha", instructions: "Activa el core en una plancha de antebrazos y mantén las caderas niveladas." },
      "ex-005": { name: "Escaladores", instructions: "Lleva las rodillas hacia el pecho desde la plancha manteniendo los hombros alineados." },
      "ex-006": { name: "Zancadas hacia atrás", instructions: "Da un paso atrás, baja ambas rodillas con control y vuelve a ponerte de pie." },
      "ex-007": { name: "Burpees", instructions: "Haz una sentadilla, salta a plancha, vuelve con los pies debajo y salta alto." },
      "ex-008": { name: "Rodillas altas", instructions: "Corre en el sitio elevando las rodillas hasta la altura de la cadera." },
      "ex-009": { name: "Press de pecho con mancuernas", instructions: "Empuja las mancuernas desde el pecho hasta estirar los brazos y baja con control." },
      "ex-010": { name: "Remo con mancuerna", instructions: "Inclínate hacia delante, lleva el peso hacia las costillas y baja despacio." },
      "ex-011": { name: "Peso muerto rumano", instructions: "Flexiona desde las caderas con la espalda recta, carga los isquios y vuelve arriba." },
      "ex-012": { name: "Press de hombros", instructions: "Empuja las pesas desde los hombros por encima de la cabeza sin arquear la zona lumbar." },
      "ex-013": { name: "Jalón al pecho", instructions: "Tira de la barra hacia la parte alta del pecho manteniendo los hombros abajo y atrás." },
      "ex-014": { name: "Curl de bíceps", instructions: "Lleva las pesas hacia los hombros manteniendo los codos cerca del cuerpo." },
      "ex-015": { name: "Extensión de tríceps con cuerda", instructions: "Empuja la cuerda hacia abajo hasta estirar los codos y vuelve con control." },
      "ex-016": { name: "Sentadilla goblet", instructions: "Sujeta un peso al pecho, baja en sentadilla y mantén el torso erguido." },
      "ex-017": { name: "Prensa de piernas", instructions: "Baja la plataforma hasta flexionar bien las rodillas y empuja con todo el pie." },
      "ex-018": { name: "Puente de glúteos", instructions: "Eleva las caderas, aprieta los glúteos arriba y baja despacio." },
      "ex-019": { name: "Elevaciones de gemelos", instructions: "Sube sobre las puntas de los pies, pausa y baja con control." },
      "ex-020": { name: "Giros rusos", instructions: "Inclínate un poco hacia atrás, activa el core y rota de lado a lado." },
      "ex-021": { name: "Abdominales bicicleta", instructions: "Alterna codo con rodilla contraria mientras extiendes la otra pierna." },
      "ex-022": { name: "Balanceos con kettlebell", instructions: "Haz bisagra de cadera, impulsa hacia delante y deja que la pesa suba al pecho." },
      "ex-023": { name: "Cuerdas de batalla", instructions: "Crea ondas rápidas con las cuerdas manteniendo rodillas suaves y core activo." },
      "ex-024": { name: "Subidas al cajón", instructions: "Sube al cajón con control, empuja con el pie delantero y baja." },
      "ex-025": { name: "Intervalos en cinta", instructions: "Alterna tramos de carrera rápida con periodos suaves de recuperación." },
      "ex-026": { name: "Calentamiento dinámico", instructions: "Haz balanceos de piernas, círculos de brazos, apertura de caderas y saltitos suaves." },
      "ex-027": { name: "Saltar la cuerda", instructions: "Mantén los codos cerca, gira la cuerda con las muñecas y rebota ligero." },
      "ex-028": { name: "Caminata de oso", instructions: "Avanza con las rodillas cerca del suelo y las caderas estables." },
      "ex-029": { name: "Plancha lateral", instructions: "Apila o separa los pies, eleva la cadera y mantén una línea larga." },
      "ex-030": { name: "Zancadas caminando", instructions: "Da un paso al frente, baja en zancada, empuja con el pie delantero y alterna." }
    },
    muscles: {
      arms: "brazos",
      back: "espalda",
      biceps: "bíceps",
      calves: "gemelos",
      cardio: "cardio",
      chest: "pecho",
      core: "core",
      full_body: "cuerpo completo",
      glutes: "glúteos",
      hamstrings: "isquiotibiales",
      hip_flexors: "flexores de cadera",
      legs: "piernas",
      mobility: "movilidad",
      obliques: "oblicuos",
      quads: "cuádriceps",
      recovery: "recuperación",
      shoulders: "hombros",
      triceps: "tríceps"
    },
    equipment: {
      battle_ropes: "cuerdas de batalla",
      bodyweight: "peso corporal",
      box: "cajón",
      cable_machine: "máquina de poleas",
      dumbbell: "mancuerna",
      dumbbells: "mancuernas",
      kettlebell: "kettlebell",
      machine: "máquina",
      treadmill: "cinta"
    },
    goals: { all: "Todo", lose_fat: "Perder grasa", build_muscle: "Ganar músculo", improve_endurance: "Resistencia" },
    difficulty: { beginner: "Principiante", intermediate: "Intermedio", advanced: "Avanzado", expert: "Experto" },
    intensity: { low: "Baja", medium: "Media", high: "Alta" },
    categories: { bodyOnly: "Solo cuerpo", cardio: "Cardio", strength: "Fuerza" }
  },
  fr: {
    ...english,
    routines: {
      "routine-hiit-burn": "Brûlage HIIT",
      "routine-cardio-blast": "Cardio intense",
      "routine-circuit-training": "Circuit d'entraînement",
      "routine-push-day": "Jour poussée",
      "routine-pull-day": "Jour tirage",
      "routine-leg-day": "Jour jambes",
      "routine-full-body": "Corps complet",
      "routine-running-prep": "Préparation course",
      "routine-conditioning": "Conditionnement"
    },
    exercises: {
      "ex-001": { name: "Pompes", instructions: "Commence en planche solide, descends la poitrine vers le sol, puis repousse." },
      "ex-002": { name: "Squats au poids du corps", instructions: "Tiens-toi droit, recule les hanches vers le bas, puis pousse dans les talons." },
      "ex-003": { name: "Jumping jacks", instructions: "Saute pieds écartés en levant les bras, puis reviens au centre en rythme." },
      "ex-004": { name: "Planche", instructions: "Gaine le centre en planche sur les avant-bras et garde les hanches alignées." },
      "ex-005": { name: "Mountain climbers", instructions: "Ramène les genoux vers la poitrine depuis la planche avec les épaules stables." },
      "ex-006": { name: "Fentes arrière", instructions: "Recule un pied, descends les deux genoux avec contrôle, puis remonte." },
      "ex-007": { name: "Burpees", instructions: "Squat, saute en planche, ramène les pieds, puis saute haut." },
      "ex-008": { name: "Montées de genoux", instructions: "Cours sur place en montant les genoux à hauteur des hanches." },
      "ex-009": { name: "Développé couché haltères", instructions: "Pousse les haltères depuis la poitrine jusqu'aux bras tendus, puis redescends." },
      "ex-010": { name: "Rowing haltère", instructions: "Penche-toi, tire le poids vers les côtes, puis descends lentement." },
      "ex-011": { name: "Soulevé de terre roumain", instructions: "Charnière aux hanches dos plat, charge les ischios, puis redresse-toi." },
      "ex-012": { name: "Développé épaules", instructions: "Pousse les poids au-dessus de la tête sans cambrer le bas du dos." },
      "ex-013": { name: "Tirage vertical", instructions: "Tire la barre vers le haut de la poitrine en gardant les épaules basses." },
      "ex-014": { name: "Curl biceps", instructions: "Monte les poids vers les épaules en gardant les coudes près du corps." },
      "ex-015": { name: "Extension triceps à la corde", instructions: "Pousse la corde vers le bas jusqu'aux coudes tendus, puis reviens." },
      "ex-016": { name: "Squat goblet", instructions: "Tiens un poids contre la poitrine, descends bas et garde le torse fier." },
      "ex-017": { name: "Presse à cuisses", instructions: "Descends le plateau jusqu'à une bonne flexion, puis pousse avec tout le pied." },
      "ex-018": { name: "Pont fessier", instructions: "Monte les hanches, serre les fessiers en haut, puis descends lentement." },
      "ex-019": { name: "Élévations mollets", instructions: "Monte sur la pointe des pieds, marque une pause, puis redescends." },
      "ex-020": { name: "Twists russes", instructions: "Incline-toi légèrement, gaine le centre et tourne de chaque côté." },
      "ex-021": { name: "Crunchs bicyclette", instructions: "Alterne coude et genou opposés en tendant l'autre jambe." },
      "ex-022": { name: "Swings kettlebell", instructions: "Charnière aux hanches, propulse-les vers l'avant et laisse monter la kettlebell." },
      "ex-023": { name: "Battle ropes", instructions: "Crée des vagues rapides avec les cordes, genoux souples et centre gainé." },
      "ex-024": { name: "Step-ups sur box", instructions: "Monte sur la box avec contrôle, pousse sur le pied avant, puis redescends." },
      "ex-025": { name: "Intervalles sur tapis", instructions: "Alterne des phases rapides avec des récupérations faciles." },
      "ex-026": { name: "Échauffement dynamique", instructions: "Enchaîne balancements de jambes, cercles de bras, ouvertures de hanches et petits sauts." },
      "ex-027": { name: "Corde à sauter", instructions: "Garde les coudes proches, tourne avec les poignets et rebondis léger." },
      "ex-028": { name: "Marche de l'ours", instructions: "Avance à quatre appuis avec les genoux près du sol et les hanches stables." },
      "ex-029": { name: "Planche latérale", instructions: "Empile ou décale les pieds, lève les hanches et garde une ligne longue." },
      "ex-030": { name: "Fentes marchées", instructions: "Avance en fente, pousse dans le pied avant et alterne les jambes." }
    },
    muscles: {
      arms: "bras",
      back: "dos",
      biceps: "biceps",
      calves: "mollets",
      cardio: "cardio",
      chest: "poitrine",
      core: "centre",
      full_body: "corps complet",
      glutes: "fessiers",
      hamstrings: "ischio-jambiers",
      hip_flexors: "fléchisseurs de hanche",
      legs: "jambes",
      mobility: "mobilité",
      obliques: "obliques",
      quads: "quadriceps",
      recovery: "récupération",
      shoulders: "épaules",
      triceps: "triceps"
    },
    equipment: {
      battle_ropes: "cordes ondulatoires",
      bodyweight: "poids du corps",
      box: "box",
      cable_machine: "machine à câble",
      dumbbell: "haltère",
      dumbbells: "haltères",
      kettlebell: "kettlebell",
      machine: "machine",
      treadmill: "tapis de course"
    },
    goals: { all: "Tout", lose_fat: "Perdre du gras", build_muscle: "Prendre du muscle", improve_endurance: "Endurance" },
    difficulty: { beginner: "Débutant", intermediate: "Intermédiaire", advanced: "Avancé", expert: "Expert" },
    intensity: { low: "Faible", medium: "Moyenne", high: "Élevée" },
    categories: { bodyOnly: "Poids du corps", cardio: "Cardio", strength: "Force" }
  },
  de: {
    ...english,
    routines: {
      "routine-hiit-burn": "HIIT-Fettverbrennung",
      "routine-cardio-blast": "Cardio-Power",
      "routine-circuit-training": "Zirkeltraining",
      "routine-push-day": "Push-Tag",
      "routine-pull-day": "Pull-Tag",
      "routine-leg-day": "Bein-Tag",
      "routine-full-body": "Ganzkörper",
      "routine-running-prep": "Laufvorbereitung",
      "routine-conditioning": "Konditionierung"
    },
    exercises: {
      "ex-001": { name: "Liegestütze", instructions: "Starte in einer stabilen Planke, senke die Brust zum Boden und drücke dich hoch." },
      "ex-002": { name: "Kniebeugen mit Körpergewicht", instructions: "Stehe aufrecht, schiebe die Hüfte nach hinten und unten und drücke dich hoch." },
      "ex-003": { name: "Hampelmänner", instructions: "Springe mit den Füßen nach außen, hebe die Arme und kehre rhythmisch zurück." },
      "ex-004": { name: "Unterarmstütz", instructions: "Spanne die Körpermitte an und halte die Hüfte in einer Linie." },
      "ex-005": { name: "Mountain Climbers", instructions: "Ziehe die Knie aus der Planke zur Brust und halte die Schultern stabil." },
      "ex-006": { name: "Ausfallschritte rückwärts", instructions: "Setze einen Fuß zurück, senke beide Knie kontrolliert und stehe wieder auf." },
      "ex-007": { name: "Burpees", instructions: "Kniebeuge, Sprung in die Planke, Füße zurück und hochspringen." },
      "ex-008": { name: "Kniehebelauf", instructions: "Laufe auf der Stelle und hebe die Knie bis auf Hüfthöhe." },
      "ex-009": { name: "Kurzhantel-Brustdrücken", instructions: "Drücke die Hanteln von der Brust hoch und senke sie kontrolliert." },
      "ex-010": { name: "Kurzhantelrudern", instructions: "Beuge dich vor, ziehe das Gewicht zu den Rippen und senke es langsam." },
      "ex-011": { name: "Rumänisches Kreuzheben", instructions: "Klappe aus der Hüfte mit geradem Rücken, lade die Beinrückseite und richte dich auf." },
      "ex-012": { name: "Schulterdrücken", instructions: "Drücke die Gewichte über Kopf, ohne den unteren Rücken zu überstrecken." },
      "ex-013": { name: "Latzug", instructions: "Ziehe die Stange zur oberen Brust und halte die Schultern tief." },
      "ex-014": { name: "Bizepscurls", instructions: "Curle die Gewichte zu den Schultern und halte die Ellbogen eng am Körper." },
      "ex-015": { name: "Trizepsdrücken am Seil", instructions: "Drücke das Seil nach unten, bis die Ellbogen gestreckt sind, und kehre zurück." },
      "ex-016": { name: "Goblet Squat", instructions: "Halte ein Gewicht vor der Brust, gehe tief in die Kniebeuge und bleib aufrecht." },
      "ex-017": { name: "Beinpresse", instructions: "Senke den Schlitten tief ab und drücke mit dem ganzen Fuß." },
      "ex-018": { name: "Glute Bridge", instructions: "Hebe die Hüfte, spanne oben die Gesäßmuskeln an und senke langsam." },
      "ex-019": { name: "Wadenheben", instructions: "Gehe auf die Fußballen, halte kurz und senke kontrolliert." },
      "ex-020": { name: "Russian Twists", instructions: "Lehne dich leicht zurück, spanne den Rumpf an und rotiere seitlich." },
      "ex-021": { name: "Bicycle Crunches", instructions: "Führe abwechselnd Ellbogen und gegenüberliegendes Knie zusammen." },
      "ex-022": { name: "Kettlebell Swings", instructions: "Klappe aus der Hüfte, strecke sie explosiv und lasse die Kugel steigen." },
      "ex-023": { name: "Battle Ropes", instructions: "Erzeuge schnelle Wellen mit den Seilen, Knie weich und Rumpf stabil." },
      "ex-024": { name: "Box Step-ups", instructions: "Steige kontrolliert auf die Box, drücke über den vorderen Fuß und steige ab." },
      "ex-025": { name: "Laufbandintervalle", instructions: "Wechsle schnelle Laufabschnitte mit lockeren Erholungsphasen." },
      "ex-026": { name: "Dynamisches Aufwärmen", instructions: "Gehe durch Beinschwünge, Armkreise, Hüftöffner und leichte Sprünge." },
      "ex-027": { name: "Seilspringen", instructions: "Halte die Ellbogen nah, drehe aus den Handgelenken und springe leicht." },
      "ex-028": { name: "Bear Crawl", instructions: "Krabble vorwärts mit Knien knapp über dem Boden und stabiler Hüfte." },
      "ex-029": { name: "Seitstütz", instructions: "Stapele oder versetze die Füße, hebe die Hüfte und halte eine lange Linie." },
      "ex-030": { name: "Gehende Ausfallschritte", instructions: "Mache einen Ausfallschritt nach vorn, drücke dich hoch und wechsle die Beine." }
    },
    muscles: {
      arms: "Arme",
      back: "Rücken",
      biceps: "Bizeps",
      calves: "Waden",
      cardio: "Cardio",
      chest: "Brust",
      core: "Rumpf",
      full_body: "Ganzkörper",
      glutes: "Gesäß",
      hamstrings: "Beinrückseite",
      hip_flexors: "Hüftbeuger",
      legs: "Beine",
      mobility: "Mobilität",
      obliques: "seitliche Bauchmuskeln",
      quads: "Quadrizeps",
      recovery: "Erholung",
      shoulders: "Schultern",
      triceps: "Trizeps"
    },
    equipment: {
      battle_ropes: "Battle Ropes",
      bodyweight: "Körpergewicht",
      box: "Box",
      cable_machine: "Kabelzug",
      dumbbell: "Kurzhantel",
      dumbbells: "Kurzhanteln",
      kettlebell: "Kettlebell",
      machine: "Maschine",
      treadmill: "Laufband"
    },
    goals: { all: "Alle", lose_fat: "Fett verlieren", build_muscle: "Muskeln aufbauen", improve_endurance: "Ausdauer" },
    difficulty: { beginner: "Anfänger", intermediate: "Mittel", advanced: "Fortgeschritten", expert: "Experte" },
    intensity: { low: "Niedrig", medium: "Mittel", high: "Hoch" },
    categories: { bodyOnly: "Nur Körper", cardio: "Cardio", strength: "Kraft" }
  },
  it: {
    ...english,
    routines: {
      "routine-hiit-burn": "Brucia HIIT",
      "routine-cardio-blast": "Cardio esplosivo",
      "routine-circuit-training": "Allenamento a circuito",
      "routine-push-day": "Giorno spinta",
      "routine-pull-day": "Giorno trazione",
      "routine-leg-day": "Giorno gambe",
      "routine-full-body": "Corpo completo",
      "routine-running-prep": "Preparazione corsa",
      "routine-conditioning": "Condizionamento"
    },
    exercises: {
      "ex-001": { name: "Piegamenti", instructions: "Parti in plank stabile, abbassa il petto verso terra e spingi su." },
      "ex-002": { name: "Squat a corpo libero", instructions: "Stai alto, porta i fianchi indietro e giù, poi risali dai talloni." },
      "ex-003": { name: "Jumping jack", instructions: "Salta aprendo i piedi e alzando le braccia, poi torna al centro." },
      "ex-004": { name: "Plank", instructions: "Contrai il core in plank sugli avambracci e tieni le anche allineate." },
      "ex-005": { name: "Mountain climber", instructions: "Porta le ginocchia al petto dalla posizione di plank mantenendo le spalle ferme." },
      "ex-006": { name: "Affondi indietro", instructions: "Fai un passo indietro, abbassa entrambe le ginocchia con controllo e torna su." },
      "ex-007": { name: "Burpee", instructions: "Squat, salto in plank, piedi sotto di te e salto verso l'alto." },
      "ex-008": { name: "Ginocchia alte", instructions: "Corri sul posto sollevando le ginocchia all'altezza delle anche." },
      "ex-009": { name: "Chest press con manubri", instructions: "Spingi i manubri dal petto fino a distendere le braccia e scendi controllato." },
      "ex-010": { name: "Rematore con manubrio", instructions: "Inclina il busto, tira il peso verso le costole e scendi lentamente." },
      "ex-011": { name: "Stacco rumeno", instructions: "Fletti dalle anche con schiena piatta, carica i femorali e torna in piedi." },
      "ex-012": { name: "Shoulder press", instructions: "Spingi i pesi sopra la testa senza inarcare la zona lombare." },
      "ex-013": { name: "Lat machine", instructions: "Tira la barra verso la parte alta del petto con spalle basse e indietro." },
      "ex-014": { name: "Curl bicipiti", instructions: "Porta i pesi verso le spalle mantenendo i gomiti vicini al corpo." },
      "ex-015": { name: "Pushdown tricipiti con corda", instructions: "Spingi la corda verso il basso fino a distendere i gomiti e torna controllato." },
      "ex-016": { name: "Goblet squat", instructions: "Tieni un peso al petto, scendi in squat e mantieni il busto alto." },
      "ex-017": { name: "Leg press", instructions: "Abbassa la pedana fino a piegare bene le ginocchia e spingi con tutto il piede." },
      "ex-018": { name: "Ponte glutei", instructions: "Spingi le anche in alto, contrai i glutei e scendi lentamente." },
      "ex-019": { name: "Calf raise", instructions: "Sali sulle punte, fai una pausa e scendi con controllo." },
      "ex-020": { name: "Russian twist", instructions: "Inclina leggermente il busto, contrai il core e ruota da un lato all'altro." },
      "ex-021": { name: "Crunch bicicletta", instructions: "Alterna gomito e ginocchio opposti mentre distendi l'altra gamba." },
      "ex-022": { name: "Swing con kettlebell", instructions: "Fletti le anche, spingile avanti e lascia salire il kettlebell al petto." },
      "ex-023": { name: "Battle rope", instructions: "Crea onde rapide con le corde mantenendo ginocchia morbide e core attivo." },
      "ex-024": { name: "Step-up sul box", instructions: "Sali sul box con controllo, spingi dal piede guida e scendi." },
      "ex-025": { name: "Intervalli su tapis roulant", instructions: "Alterna tratti di corsa veloce a recuperi facili." },
      "ex-026": { name: "Riscaldamento dinamico", instructions: "Esegui slanci delle gambe, circonduzioni delle braccia, aperture delle anche e saltelli leggeri." },
      "ex-027": { name: "Corda", instructions: "Tieni i gomiti vicini, gira la corda con i polsi e rimbalza leggero." },
      "ex-028": { name: "Bear crawl", instructions: "Avanza a quattro appoggi con ginocchia vicine al pavimento e anche stabili." },
      "ex-029": { name: "Plank laterale", instructions: "Sovrapponi o sfalsa i piedi, solleva le anche e mantieni una linea lunga." },
      "ex-030": { name: "Affondi camminati", instructions: "Fai un passo in affondo, spingi dal piede davanti e alterna le gambe." }
    },
    muscles: {
      arms: "braccia",
      back: "schiena",
      biceps: "bicipiti",
      calves: "polpacci",
      cardio: "cardio",
      chest: "petto",
      core: "core",
      full_body: "corpo completo",
      glutes: "glutei",
      hamstrings: "femorali",
      hip_flexors: "flessori dell'anca",
      legs: "gambe",
      mobility: "mobilità",
      obliques: "obliqui",
      quads: "quadricipiti",
      recovery: "recupero",
      shoulders: "spalle",
      triceps: "tricipiti"
    },
    equipment: {
      battle_ropes: "battle rope",
      bodyweight: "corpo libero",
      box: "box",
      cable_machine: "macchina ai cavi",
      dumbbell: "manubrio",
      dumbbells: "manubri",
      kettlebell: "kettlebell",
      machine: "macchina",
      treadmill: "tapis roulant"
    },
    goals: { all: "Tutto", lose_fat: "Perdere grasso", build_muscle: "Aumentare muscolo", improve_endurance: "Resistenza" },
    difficulty: { beginner: "Principiante", intermediate: "Intermedio", advanced: "Avanzato", expert: "Esperto" },
    intensity: { low: "Bassa", medium: "Media", high: "Alta" },
    categories: { bodyOnly: "Corpo libero", cardio: "Cardio", strength: "Forza" }
  },
  zh: {
    ...english,
    routines: {
      "routine-hiit-burn": "HIIT 燃脂",
      "routine-cardio-blast": "有氧爆发",
      "routine-circuit-training": "循环训练",
      "routine-push-day": "推力日",
      "routine-pull-day": "拉力日",
      "routine-leg-day": "腿部日",
      "routine-full-body": "全身训练",
      "routine-running-prep": "跑步准备",
      "routine-conditioning": "体能训练"
    },
    exercises: {
      "ex-001": { name: "俯卧撑", instructions: "从稳定平板开始，胸部向地面下降，然后推回起始位置。" },
      "ex-002": { name: "自重深蹲", instructions: "站直，臀部向后向下坐，再通过脚跟发力站起。" },
      "ex-003": { name: "开合跳", instructions: "双脚跳开同时双臂上举，再有节奏地回到中间。" },
      "ex-004": { name: "平板支撑", instructions: "前臂支撑，收紧核心，并保持髋部水平。" },
      "ex-005": { name: "登山跑", instructions: "从平板姿势交替把膝盖拉向胸口，肩膀保持稳定。" },
      "ex-006": { name: "后撤弓步", instructions: "一脚向后迈，双膝受控下沉，然后回到站姿。" },
      "ex-007": { name: "波比跳", instructions: "下蹲、跳回平板、双脚收回，再向上跳起。" },
      "ex-008": { name: "高抬腿", instructions: "原地跑步，并将膝盖抬到髋部高度。" },
      "ex-009": { name: "哑铃卧推", instructions: "从胸前推起哑铃直到手臂伸直，再受控下降。" },
      "ex-010": { name: "哑铃划船", instructions: "身体前倾，把重量拉向肋部，然后慢慢放下。" },
      "ex-011": { name: "罗马尼亚硬拉", instructions: "髋部折叠，背部保持平直，感受腿后侧发力后站直。" },
      "ex-012": { name: "肩推", instructions: "从肩部高度把重量推过头顶，不要过度弓腰。" },
      "ex-013": { name: "高位下拉", instructions: "把杆拉向上胸，肩膀保持下沉并向后。" },
      "ex-014": { name: "二头弯举", instructions: "把重量弯举到肩部，肘部保持靠近身体。" },
      "ex-015": { name: "绳索三头下压", instructions: "把绳索向下压到肘部伸直，再受控回位。" },
      "ex-016": { name: "壶铃杯式深蹲", instructions: "把重量抱在胸前，深蹲下去，并保持躯干挺直。" },
      "ex-017": { name: "腿举", instructions: "下放踏板至膝盖充分弯曲，再用整个脚掌发力推起。" },
      "ex-018": { name: "臀桥", instructions: "髋部向上推，顶端收紧臀部，然后慢慢下降。" },
      "ex-019": { name: "提踵", instructions: "踮起脚尖，稍作停顿，再受控下降。" },
      "ex-020": { name: "俄罗斯转体", instructions: "身体微微后仰，收紧核心，左右旋转。" },
      "ex-021": { name: "自行车卷腹", instructions: "交替让肘部靠近对侧膝盖，同时伸直另一条腿。" },
      "ex-022": { name: "壶铃摆动", instructions: "髋部折叠，向前爆发伸髋，让壶铃摆到胸口高度。" },
      "ex-023": { name: "战绳", instructions: "用战绳快速制造波浪，膝盖微屈并收紧核心。" },
      "ex-024": { name: "箱上踏步", instructions: "受控踏上箱子，通过前脚发力，然后下回地面。" },
      "ex-025": { name: "跑步机间歇", instructions: "快速跑段和轻松恢复段交替进行。" },
      "ex-026": { name: "动态热身", instructions: "依次完成摆腿、手臂绕环、开髋和轻跳。" },
      "ex-027": { name: "跳绳", instructions: "肘部靠近身体，用手腕转绳，轻盈弹跳。" },
      "ex-028": { name: "熊爬", instructions: "膝盖贴近地面向前爬行，并保持髋部稳定。" },
      "ex-029": { name: "侧平板", instructions: "双脚叠放或错开，抬起髋部，让身体保持一条直线。" },
      "ex-030": { name: "行走弓步", instructions: "向前迈步成弓步，通过前脚发力起身并交替双腿。" }
    },
    muscles: {
      arms: "手臂",
      back: "背部",
      biceps: "二头肌",
      calves: "小腿",
      cardio: "有氧",
      chest: "胸部",
      core: "核心",
      full_body: "全身",
      glutes: "臀部",
      hamstrings: "腘绳肌",
      hip_flexors: "髋屈肌",
      legs: "腿部",
      mobility: "灵活性",
      obliques: "腹斜肌",
      quads: "股四头肌",
      recovery: "恢复",
      shoulders: "肩部",
      triceps: "三头肌"
    },
    equipment: {
      battle_ropes: "战绳",
      bodyweight: "自重",
      box: "跳箱",
      cable_machine: "绳索器械",
      dumbbell: "哑铃",
      dumbbells: "哑铃",
      kettlebell: "壶铃",
      machine: "器械",
      treadmill: "跑步机"
    },
    goals: { all: "全部", lose_fat: "减脂", build_muscle: "增肌", improve_endurance: "耐力" },
    difficulty: { beginner: "初级", intermediate: "中级", advanced: "高级", expert: "专家" },
    intensity: { low: "低", medium: "中", high: "高" },
    categories: { bodyOnly: "自重", cardio: "有氧", strength: "力量" }
  },
  tr: english,
  ru: english,
  hi: english,
  pl: english,
  ko: english
};

export function normalizeLanguage(language?: string): SupportedOrFallback {
  if (language?.startsWith("es")) return "es";
  if (language?.startsWith("fr")) return "fr";
  if (language?.startsWith("de")) return "de";
  if (language?.startsWith("it")) return "it";
  if (language?.startsWith("zh")) return "zh";
  if (language?.startsWith("tr")) return "tr";
  if (language?.startsWith("ru")) return "ru";
  if (language?.startsWith("hi")) return "hi";
  if (language?.startsWith("pl")) return "pl";
  if (language?.startsWith("ko")) return "ko";
  return "en";
}

export function localizeWorkoutName(language: string | undefined, id: string, fallback: string) {
  return pick(language, "routines", id, fallback);
}

export function localizeExerciseName(language: string | undefined, id: string, fallback: string) {
  return copies[normalizeLanguage(language)].exercises[id]?.name ?? english.exercises[id]?.name ?? fallback;
}

export function localizeExerciseInstructions(language: string | undefined, id: string, fallback: string) {
  return copies[normalizeLanguage(language)].exercises[id]?.instructions ?? english.exercises[id]?.instructions ?? fallback;
}

export function localizeMuscle(language: string | undefined, muscle: string) {
  return pick(language, "muscles", muscle, formatToken(muscle));
}

export function localizeEquipment(language: string | undefined, equipment: string) {
  return pick(language, "equipment", equipment, formatToken(equipment));
}

export function localizeWorkoutGoal(language: string | undefined, goal: string) {
  return pick(language, "goals", goal, formatToken(goal));
}

export function localizeDifficulty(language: string | undefined, difficulty: string) {
  return pick(language, "difficulty", difficulty, formatToken(difficulty));
}

export function localizeIntensity(language: string | undefined, intensity: string) {
  return pick(language, "intensity", intensity, formatToken(intensity));
}

export function localizeExerciseCategory(language: string | undefined, category: "bodyOnly" | "cardio" | "strength") {
  return pick(language, "categories", category, formatToken(category));
}

function pick(sectionLanguage: string | undefined, section: keyof Omit<LanguageCopy, "exercises">, key: string, fallback: string) {
  const language = normalizeLanguage(sectionLanguage);
  return copies[language][section][key] ?? english[section][key] ?? fallback;
}

function formatToken(value: string) {
  return value.replace(/_/g, " ");
}
