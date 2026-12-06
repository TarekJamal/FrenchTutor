/* =========================================================
   كرواسو — محتوى المنهج
   كل عنصر: fr (الفرنسية) / ar (المعنى) / pr (النطق بالعربي)
             ex (جملة مثال) / exAr (ترجمة المثال)
   ========================================================= */

const COURSE = [
  {
    id: "u1",
    title: "البداية",
    fr: "Premiers pas",
    icon: "🚀",
    color: "#5b8cff",
    desc: "أول خطوة: التحيات، المجاملات، وتقديم نفسك.",
    lessons: [
      {
        id: "u1l1",
        title: "التحيات",
        fr: "Les salutations",
        icon: "👋",
        desc: "قول صباح الخير والسلام والوداع بشكل صحيح.",
        tip: "Bonjour تُستخدم نهاراً، وBonsoir بعد العصر. مع الأصدقاء استخدم Salut.",
        items: [
          { fr: "Bonjour", ar: "صباح الخير / مرحباً", pr: "بُونْجُور", ex: "Bonjour, ça va ?", exAr: "مرحباً، كيف الحال؟" },
          { fr: "Bonsoir", ar: "مساء الخير", pr: "بُونْسْوَار", ex: "Bonsoir, madame.", exAr: "مساء الخير يا سيدة." },
          { fr: "Salut", ar: "أهلاً (غير رسمي)", pr: "سَالُو", ex: "Salut, mon ami !", exAr: "أهلاً يا صديقي!" },
          { fr: "Au revoir", ar: "إلى اللقاء", pr: "أُو رُوفْوَار", ex: "Au revoir, à demain.", exAr: "إلى اللقاء، أراك غداً." },
          { fr: "À bientôt", ar: "أراك قريباً", pr: "آ بْيَانْتُو", ex: "À bientôt, Marie !", exAr: "أراك قريباً يا ماري!" },
          { fr: "Bonne nuit", ar: "تصبح على خير", pr: "بُون نْوِي", ex: "Bonne nuit, mon enfant.", exAr: "تصبح على خير يا صغيري." },
          { fr: "Comment ça va ?", ar: "كيف الحال؟", pr: "كُومَان سَا ڤَا", ex: "Comment ça va aujourd'hui ?", exAr: "كيف حالك اليوم؟" },
          { fr: "Ça va bien", ar: "أنا بخير", pr: "سَا ڤَا بْيَان", ex: "Ça va bien, merci.", exAr: "أنا بخير، شكراً." }
        ]
      },
      {
        id: "u1l2",
        title: "المجاملات",
        fr: "Les politesses",
        icon: "🙏",
        desc: "كلمات الشكر والطلب والاعتذار.",
        tip: "قل Merci كثيراً! وS'il vous plaît مع أي طلب، هتفرق كتير في فرنسا.",
        items: [
          { fr: "Merci", ar: "شكراً", pr: "مِيرْسِي", ex: "Merci beaucoup !", exAr: "شكراً جزيلاً!" },
          { fr: "De rien", ar: "على الرحب والسعة", pr: "دُو رْيَان", ex: "Merci ! — De rien.", exAr: "شكراً! — على الرحب والسعة." },
          { fr: "S'il vous plaît", ar: "من فضلك", pr: "سِيل ڤُو پْلِيه", ex: "Un café, s'il vous plaît.", exAr: "قهوة من فضلك." },
          { fr: "Excusez-moi", ar: "عذراً / لو سمحت", pr: "إِكْسْكُوزِيه مُوَا", ex: "Excusez-moi, monsieur.", exAr: "عذراً يا سيدي." },
          { fr: "Pardon", ar: "آسف / المعذرة", pr: "پَارْدُون", ex: "Pardon, je suis en retard.", exAr: "آسف، أنا متأخر." },
          { fr: "Oui", ar: "نعم", pr: "وِي", ex: "Oui, bien sûr.", exAr: "نعم، بالتأكيد." },
          { fr: "Non", ar: "لا", pr: "نُون", ex: "Non, merci.", exAr: "لا، شكراً." },
          { fr: "D'accord", ar: "حسناً / موافق", pr: "دَاكُور", ex: "D'accord, à demain.", exAr: "حسناً، إلى الغد." }
        ]
      },
      {
        id: "u1l3",
        title: "من أنا؟",
        fr: "Je me présente",
        icon: "🪪",
        desc: "قدّم نفسك: اسمك، بلدك، واللغة التي تتحدثها.",
        tip: "Enchanté للمذكر وEnchantée للمؤنث، والنطق تقريباً واحد.",
        items: [
          { fr: "Je m'appelle…", ar: "اسمي…", pr: "جُو مَابِيل", ex: "Je m'appelle Tarek.", exAr: "اسمي طارق." },
          { fr: "Comment tu t'appelles ?", ar: "ما اسمك؟", pr: "كُومَان تُو تَابِيل", ex: "Salut ! Comment tu t'appelles ?", exAr: "أهلاً! ما اسمك؟" },
          { fr: "Enchanté(e)", ar: "تشرفنا", pr: "أُونْشُونْتِيه", ex: "Enchanté, je m'appelle Sara.", exAr: "تشرفنا، اسمي سارة." },
          { fr: "Je suis égyptien(ne)", ar: "أنا مصري / مصرية", pr: "جُو سْوِي إِيجِپْسْيَان", ex: "Je suis égyptienne.", exAr: "أنا مصرية." },
          { fr: "J'habite au Caire", ar: "أسكن في القاهرة", pr: "جَابِيت أُو كِير", ex: "J'habite au Caire, en Égypte.", exAr: "أسكن في القاهرة، في مصر." },
          { fr: "Je parle arabe", ar: "أتحدث العربية", pr: "جُو پَارْل أَرَاب", ex: "Je parle arabe et un peu français.", exAr: "أتحدث العربية وقليلاً من الفرنسية." },
          { fr: "Comment allez-vous ?", ar: "كيف حالك؟ (رسمي)", pr: "كُومَان تَالِيه ڤُو", ex: "Bonjour, comment allez-vous ?", exAr: "مرحباً، كيف حالك؟" },
          { fr: "Très bien", ar: "جيد جداً", pr: "تْرِيه بْيَان", ex: "Très bien, merci.", exAr: "جيد جداً، شكراً." }
        ]
      }
    ]
  },
  {
    id: "u2",
    title: "الأرقام والألوان",
    fr: "Les nombres et les couleurs",
    icon: "🔢",
    color: "#ffb347",
    desc: "الأرقام والألوان: أساس كل محادثة.",
    lessons: [
      {
        id: "u2l1",
        title: "من 0 إلى 10",
        fr: "Les nombres 0–10",
        icon: "0️⃣",
        desc: "أول عشرة أرقام بالفرنسية مع أمثلة.",
        tip: "الأرقام من أهم أساسيات الفرنسية، كررها بصوت عالٍ كل يوم.",
        items: [
          { fr: "zéro", ar: "صفر", pr: "زِيرُو", ex: "Zéro, un, deux…", exAr: "صفر، واحد، اثنان…" },
          { fr: "un", ar: "واحد", pr: "أَنْ", ex: "J'ai un chat.", exAr: "عندي قط واحد." },
          { fr: "deux", ar: "اثنان", pr: "دُو", ex: "Deux cafés, s'il vous plaît.", exAr: "قهوتان من فضلك." },
          { fr: "trois", ar: "ثلاثة", pr: "تْرْوَا", ex: "Il y a trois livres.", exAr: "هناك ثلاثة كتب." },
          { fr: "quatre", ar: "أربعة", pr: "كَاتْر", ex: "La table a quatre chaises.", exAr: "الطاولة لها أربعة كراسي." },
          { fr: "cinq", ar: "خمسة", pr: "سَانك", ex: "J'ai cinq doigts.", exAr: "عندي خمسة أصابع." },
          { fr: "six", ar: "ستة", pr: "سِيس", ex: "Six heures du matin.", exAr: "السادسة صباحاً." },
          { fr: "sept", ar: "سبعة", pr: "سِيت", ex: "Une semaine a sept jours.", exAr: "الأسبوع سبعة أيام." },
          { fr: "huit", ar: "ثمانية", pr: "وِيت", ex: "Huit heures du soir.", exAr: "الثامنة مساءً." },
          { fr: "neuf", ar: "تسعة", pr: "نُوف", ex: "Neuf élèves dans la classe.", exAr: "تسعة تلاميذ في الفصل." },
          { fr: "dix", ar: "عشرة", pr: "دِيس", ex: "Dix minutes, s'il vous plaît.", exAr: "عشر دقائق من فضلك." }
        ]
      },
      {
        id: "u2l2",
        title: "من 11 إلى 20",
        fr: "Les nombres 11–20",
        icon: "1️⃣",
        desc: "أكمل العدّ حتى عشرين.",
        tip: "بعد 16 تأتي الأرقام مركبة: dix-sept = عشرة + سبعة.",
        items: [
          { fr: "onze", ar: "أحد عشر", pr: "أُونْز", ex: "Onze joueurs sur le terrain.", exAr: "أحد عشر لاعباً في الملعب." },
          { fr: "douze", ar: "اثنا عشر", pr: "دُوز", ex: "Douze mois dans l'année.", exAr: "اثنا عشر شهراً في السنة." },
          { fr: "treize", ar: "ثلاثة عشر", pr: "تْرِيز", ex: "Il a treize ans.", exAr: "عمره ثلاثة عشر عاماً." },
          { fr: "quatorze", ar: "أربعة عشر", pr: "كَاتُورْز", ex: "Quatorze jours de vacances.", exAr: "أربعة عشر يوماً من الإجازة." },
          { fr: "quinze", ar: "خمسة عشر", pr: "كَانْز", ex: "Quinze minutes de marche.", exAr: "خمسة عشر دقيقة مشي." },
          { fr: "seize", ar: "ستة عشر", pr: "سِيز", ex: "Seize élèves dans la classe.", exAr: "ستة عشر تلميذاً في الفصل." },
          { fr: "dix-sept", ar: "سبعة عشر", pr: "دِيسِيت", ex: "Elle a dix-sept ans.", exAr: "عمرها سبعة عشر عاماً." },
          { fr: "dix-huit", ar: "ثمانية عشر", pr: "دِيزْوِيت", ex: "Il est dix-huit heures.", exAr: "الساعة الثامنة عشرة." },
          { fr: "dix-neuf", ar: "تسعة عشر", pr: "دِيزْنُوف", ex: "Dix-neuf euros, s'il vous plaît.", exAr: "تسعة عشر يورو من فضلك." },
          { fr: "vingt", ar: "عشرون", pr: "ڤَان", ex: "Vingt minutes de pause.", exAr: "عشرون دقيقة استراحة." }
        ]
      },
      {
        id: "u2l3",
        title: "العشرات",
        fr: "Les dizaines",
        icon: "💯",
        desc: "من 30 إلى 100، مع لغز السبعين والثمانين!",
        tip: "70 = soixante-dix (ستون + عشرة)، و80 = quatre-vingts (أربع عشرينات)، و90 = quatre-vingt-dix. غريبة لكنها ممتعة!",
        items: [
          { fr: "trente", ar: "ثلاثون", pr: "تْرَانْت", ex: "Trente jours en avril.", exAr: "ثلاثون يوماً في أبريل." },
          { fr: "quarante", ar: "أربعون", pr: "كَارَانْت", ex: "Quarante euros.", exAr: "أربعون يورو." },
          { fr: "cinquante", ar: "خمسون", pr: "سَانْكَانْت", ex: "Cinquante personnes.", exAr: "خمسون شخصاً." },
          { fr: "soixante", ar: "ستون", pr: "سْوَاسَانْت", ex: "Soixante minutes.", exAr: "ستون دقيقة." },
          { fr: "soixante-dix", ar: "سبعون", pr: "سْوَاسَانْت دِيس", ex: "Il a soixante-dix ans.", exAr: "عمره سبعون عاماً." },
          { fr: "quatre-vingts", ar: "ثمانون", pr: "كَاتْر ڤَان", ex: "Quatre-vingts euros.", exAr: "ثمانون يورو." },
          { fr: "quatre-vingt-dix", ar: "تسعون", pr: "كَاتْر ڤَان دِيس", ex: "Quatre-vingt-dix minutes.", exAr: "تسعون دقيقة." },
          { fr: "cent", ar: "مئة", pr: "سَان", ex: "Cent pour cent.", exAr: "مئة بالمئة." }
        ]
      },
      {
        id: "u2l4",
        title: "الألوان",
        fr: "Les couleurs",
        icon: "🎨",
        desc: "الألوان الأساسية مع جمل بسيطة.",
        tip: "الصفات تتبع الاسم في الجنس والعدد: un chat noir / une robe noire.",
        items: [
          { fr: "rouge", ar: "أحمر", pr: "رُوج", ex: "La rose est rouge.", exAr: "الوردة حمراء." },
          { fr: "bleu", ar: "أزرق", pr: "بْلُو", ex: "Le ciel est bleu.", exAr: "السماء زرقاء." },
          { fr: "vert", ar: "أخضر", pr: "ڤِير", ex: "L'arbre est vert.", exAr: "الشجرة خضراء." },
          { fr: "jaune", ar: "أصفر", pr: "جُون", ex: "Le soleil est jaune.", exAr: "الشمس صفراء." },
          { fr: "noir", ar: "أسود", pr: "نْوَار", ex: "Le chat est noir.", exAr: "القط أسود." },
          { fr: "blanc", ar: "أبيض", pr: "بْلَان", ex: "Le lait est blanc.", exAr: "الحليب أبيض." },
          { fr: "orange", ar: "برتقالي", pr: "أُورَانْج", ex: "La fleur est orange.", exAr: "الزهرة برتقالية." },
          { fr: "rose", ar: "وردي", pr: "رُوز", ex: "Le gâteau est rose.", exAr: "الكيك وردي." },
          { fr: "violet", ar: "بنفسجي", pr: "ڤْيُولِيه", ex: "Le livre est violet.", exAr: "الكتاب بنفسجي." },
          { fr: "marron", ar: "بني", pr: "مَارُون", ex: "La table est marron.", exAr: "الطاولة بنية." }
        ]
      }
    ]
  },
  {
    id: "u3",
    title: "العائلة والأصدقاء",
    fr: "La famille et les amis",
    icon: "👨‍👩‍👧",
    color: "#ff8fb1",
    desc: "تحدث عن عائلتك وأصدقائك.",
    lessons: [
      {
        id: "u3l1",
        title: "أفراد العائلة",
        fr: "La famille",
        icon: "👪",
        desc: "الأم، الأب، الأخ، الأخت…",
        tip: "le للمذكر وla للمؤنث. تعلّم الاسم مع أداته من البداية.",
        items: [
          { fr: "la mère", ar: "الأم", pr: "لَا مِير", ex: "Ma mère est gentille.", exAr: "أمي طيبة." },
          { fr: "le père", ar: "الأب", pr: "لُو پِير", ex: "Mon père travaille.", exAr: "أبي يعمل." },
          { fr: "le frère", ar: "الأخ", pr: "لُو فْرِير", ex: "J'ai un frère.", exAr: "عندي أخ." },
          { fr: "la sœur", ar: "الأخت", pr: "لَا سُور", ex: "Ma sœur est petite.", exAr: "أختي صغيرة." },
          { fr: "le fils", ar: "الابن", pr: "لُو فِيس", ex: "Leur fils est grand.", exAr: "ابنهم كبير." },
          { fr: "la fille", ar: "الابنة / البنت", pr: "لَا فِي", ex: "La fille joue dans le jardin.", exAr: "البنت تلعب في الحديقة." },
          { fr: "les parents", ar: "الوالدان", pr: "لِيه پَارَان", ex: "Mes parents habitent au Caire.", exAr: "والداي يسكنان في القاهرة." },
          { fr: "la famille", ar: "العائلة", pr: "لَا فَامِي", ex: "Ma famille est grande.", exAr: "عائلتي كبيرة." }
        ]
      },
      {
        id: "u3l2",
        title: "الأقارب والأصدقاء",
        fr: "La famille et les amis",
        icon: "🤝",
        desc: "الجد والجدة والأعمام والأصدقاء.",
        tip: "l' تُستخدم قبل حرف متحرك: l'ami بدلاً من le ami.",
        items: [
          { fr: "le grand-père", ar: "الجد", pr: "لُو گْرَان پِير", ex: "Mon grand-père est sage.", exAr: "جدي حكيم." },
          { fr: "la grand-mère", ar: "الجدة", pr: "لَا گْرَان مِير", ex: "Ma grand-mère fait des gâteaux.", exAr: "جدتي تصنع الكيك." },
          { fr: "l'oncle", ar: "العم / الخال", pr: "لُونْكْل", ex: "Mon oncle est médecin.", exAr: "عمي طبيب." },
          { fr: "la tante", ar: "العمة / الخالة", pr: "لَا تَانْت", ex: "Ma tante est gentille.", exAr: "خالتي طيبة." },
          { fr: "le cousin", ar: "ابن العم / ابن الخال", pr: "لُو كُوزَان", ex: "Mon cousin est mon ami.", exAr: "ابن عمي صديقي." },
          { fr: "la cousine", ar: "ابنة العم / ابنة الخال", pr: "لَا كُوزِين", ex: "Ma cousine habite à Paris.", exAr: "ابنة عمي تسكن في باريس." },
          { fr: "l'ami", ar: "الصديق", pr: "لَامِي", ex: "Mon ami parle français.", exAr: "صديقي يتحدث الفرنسية." },
          { fr: "l'amie", ar: "الصديقة", pr: "لَامِي", ex: "Mon amie est française.", exAr: "صديقتي فرنسية." }
        ]
      }
    ]
  },
  {
    id: "u4",
    title: "الطعام والشراب",
    fr: "La nourriture",
    icon: "🥐",
    color: "#ffc857",
    desc: "من المقهى إلى المائدة: كلمات الأكل والشرب.",
    lessons: [
      {
        id: "u4l1",
        title: "في المقهى",
        fr: "Au café",
        icon: "☕",
        desc: "اطلب قهوة وكرواسون مثل الباريسيين.",
        tip: "في المقهى قل: Un café, s'il vous plaît. ولا تنسَ L'addition للحساب.",
        items: [
          { fr: "le café", ar: "القهوة", pr: "لُو كَافِيه", ex: "Un café, s'il vous plaît.", exAr: "قهوة من فضلك." },
          { fr: "le thé", ar: "الشاي", pr: "لُو تِيه", ex: "Je bois du thé.", exAr: "أشرب الشاي." },
          { fr: "l'eau", ar: "الماء", pr: "لُو", ex: "Une bouteille d'eau.", exAr: "زجاجة ماء." },
          { fr: "le lait", ar: "الحليب", pr: "لُو لِيه", ex: "Le café avec du lait.", exAr: "قهوة بالحليب." },
          { fr: "le sucre", ar: "السكر", pr: "لُو سُوكْر", ex: "Sans sucre, merci.", exAr: "بدون سكر، شكراً." },
          { fr: "le croissant", ar: "الكرواسون", pr: "لُو كْرْوَاسَان", ex: "Un croissant au beurre.", exAr: "كرواسون بالزبدة." },
          { fr: "le pain", ar: "الخبز", pr: "لُو پَان", ex: "Le pain est frais.", exAr: "الخبز طازج." },
          { fr: "l'addition", ar: "الحساب / الفاتورة", pr: "لَادِيسْيُون", ex: "L'addition, s'il vous plaît.", exAr: "الحساب من فضلك." }
        ]
      },
      {
        id: "u4l2",
        title: "طعام لذيذ",
        fr: "Bon appétit !",
        icon: "🍽️",
        desc: "أطعمة أساسية من كل بيت.",
        tip: "du / de la تعني «بعض»: Je mange du riz = آكل بعض الأرز.",
        items: [
          { fr: "le fromage", ar: "الجبن", pr: "لُو فْرُومَاج", ex: "J'aime le fromage.", exAr: "أحب الجبن." },
          { fr: "la pomme", ar: "التفاحة", pr: "لَا پُوم", ex: "La pomme est verte.", exAr: "التفاحة خضراء." },
          { fr: "l'orange", ar: "البرتقالة", pr: "لُورَانْج", ex: "Le jus d'orange est bon.", exAr: "عصير البرتقال لذيذ." },
          { fr: "le poulet", ar: "الدجاج", pr: "لُو پُولِيه", ex: "Le poulet est délicieux.", exAr: "الدجاج لذيذ." },
          { fr: "le riz", ar: "الأرز", pr: "لُو رِي", ex: "Je mange du riz.", exAr: "آكل الأرز." },
          { fr: "la salade", ar: "السلطة", pr: "لَا سَالَاد", ex: "Une salade fraîche.", exAr: "سلطة طازجة." },
          { fr: "le poisson", ar: "السمك", pr: "لُو پْوَاسُون", ex: "Le poisson est frais.", exAr: "السمك طازج." },
          { fr: "le gâteau", ar: "الكيك", pr: "لُو گَاتُو", ex: "Un gâteau au chocolat.", exAr: "كيك بالشوكولاتة." }
        ]
      }
    ]
  },
  {
    id: "u5",
    title: "الحيوانات",
    fr: "Les animaux",
    icon: "🐾",
    color: "#43d9a3",
    desc: "أسماء الحيوانات مع أمثلة سهلة.",
    lessons: [
      {
        id: "u5l1",
        title: "حيوانات أليفة",
        fr: "Les animaux de compagnie",
        icon: "🐱",
        desc: "القط، الكلب، الطائر، والأرنب.",
        tip: "le chat = القط، la chatte = القطة. حافظ على الأدوات.",
        items: [
          { fr: "le chat", ar: "القط", pr: "لُو شَا", ex: "Le chat dort.", exAr: "القط نائم." },
          { fr: "le chien", ar: "الكلب", pr: "لُو شْيَان", ex: "Le chien joue.", exAr: "الكلب يلعب." },
          { fr: "l'oiseau", ar: "الطائر", pr: "لْوَازُو", ex: "L'oiseau chante.", exAr: "الطائر يغني." },
          { fr: "le poisson", ar: "السمكة", pr: "لُو پْوَاسُون", ex: "Le poisson nage.", exAr: "السمكة تسبح." },
          { fr: "le lapin", ar: "الأرنب", pr: "لُو لَاپَان", ex: "Le lapin mange une carotte.", exAr: "الأرنب يأكل جزرة." },
          { fr: "la souris", ar: "الفأر", pr: "لَا سُورِي", ex: "La souris est petite.", exAr: "الفأر صغير." },
          { fr: "le cheval", ar: "الحصان", pr: "لُو شُوڤَال", ex: "Le cheval court.", exAr: "الحصان يجري." }
        ]
      },
      {
        id: "u5l2",
        title: "حيوانات أخرى",
        fr: "D'autres animaux",
        icon: "🦁",
        desc: "من البقرة إلى الأسد والفيل.",
        tip: "جمع les ينطق «ليه»: les lions = الأسود.",
        items: [
          { fr: "la vache", ar: "البقرة", pr: "لَا ڤَاش", ex: "La vache donne du lait.", exAr: "البقرة تعطي الحليب." },
          { fr: "le lion", ar: "الأسد", pr: "لُو لْيُون", ex: "Le lion est fort.", exAr: "الأسد قوي." },
          { fr: "l'éléphant", ar: "الفيل", pr: "لِيلِيفَان", ex: "L'éléphant est grand.", exAr: "الفيل كبير." },
          { fr: "le singe", ar: "القرد", pr: "لُو سَانْج", ex: "Le singe grimpe.", exAr: "القرد يتسلق." },
          { fr: "le canard", ar: "البطة", pr: "لُو كَانَار", ex: "Le canard nage.", exAr: "البطة تسبح." },
          { fr: "la poule", ar: "الدجاجة", pr: "لَا پُول", ex: "La poule pond des œufs.", exAr: "الدجاجة تضع البيض." },
          { fr: "le serpent", ar: "الثعبان", pr: "لُو سِيرْپَان", ex: "Le serpent est long.", exAr: "الثعبان طويل." }
        ]
      }
    ]
  },
  {
    id: "u6",
    title: "الوقت",
    fr: "Le temps",
    icon: "📅",
    color: "#a78bfa",
    desc: "الأيام والشهور وكيف تتكلم عن الوقت.",
    lessons: [
      {
        id: "u6l1",
        title: "أيام الأسبوع",
        fr: "Les jours de la semaine",
        icon: "🗓️",
        desc: "من الاثنين إلى الأحد.",
        tip: "أيام الأسبوع لا تُكتب بحرف كبير في الفرنسية.",
        items: [
          { fr: "lundi", ar: "الاثنين", pr: "لَانْدِي", ex: "Lundi, je travaille.", exAr: "الاثنين أعمل." },
          { fr: "mardi", ar: "الثلاثاء", pr: "مَارْدِي", ex: "Mardi, c'est la fête.", exAr: "الثلاثاء عيد." },
          { fr: "mercredi", ar: "الأربعاء", pr: "مِيرْكْرُودِي", ex: "Mercredi, je vais à l'école.", exAr: "الأربعاء أذهب إلى المدرسة." },
          { fr: "jeudi", ar: "الخميس", pr: "جُودِي", ex: "Jeudi, il pleut.", exAr: "الخميس تمطر." },
          { fr: "vendredi", ar: "الجمعة", pr: "ڤَانْدْرُودِي", ex: "Vendredi, c'est le week-end.", exAr: "الجمعة نهاية الأسبوع." },
          { fr: "samedi", ar: "السبت", pr: "سَامْدِي", ex: "Samedi, je dors.", exAr: "السبت أنام." },
          { fr: "dimanche", ar: "الأحد", pr: "دِيمَانْش", ex: "Dimanche, je me repose.", exAr: "الأحد أستريح." }
        ]
      },
      {
        id: "u6l2",
        title: "شهور السنة",
        fr: "Les mois de l'année",
        icon: "📆",
        desc: "الشهور الاثنا عشر.",
        tip: "الشهور أيضاً بحروف صغيرة: janvier وليس Janvier.",
        items: [
          { fr: "janvier", ar: "يناير", pr: "جَانْڤْيِيه", ex: "Janvier est froid.", exAr: "يناير بارد." },
          { fr: "février", ar: "فبراير", pr: "فِيفْرِيِيه", ex: "Février est court.", exAr: "فبراير قصير." },
          { fr: "mars", ar: "مارس", pr: "مَارْس", ex: "Mars, c'est le printemps.", exAr: "مارس هو الربيع." },
          { fr: "avril", ar: "أبريل", pr: "أَڤْرِيل", ex: "Avril est doux.", exAr: "أبريل معتدل." },
          { fr: "mai", ar: "مايو", pr: "مِيه", ex: "Mai est beau.", exAr: "مايو جميل." },
          { fr: "juin", ar: "يونيو", pr: "جْوَان", ex: "Juin est chaud.", exAr: "يونيو حار." },
          { fr: "juillet", ar: "يوليو", pr: "جْوِيِيه", ex: "Juillet, c'est l'été.", exAr: "يوليو هو الصيف." },
          { fr: "août", ar: "أغسطس", pr: "أُوت", ex: "Août est très chaud.", exAr: "أغسطس حار جداً." },
          { fr: "septembre", ar: "سبتمبر", pr: "سِيپْتَانْبْر", ex: "Septembre, c'est la rentrée.", exAr: "سبتمبر بداية الدراسة." },
          { fr: "octobre", ar: "أكتوبر", pr: "أُوكْتُوبْر", ex: "Octobre est agréable.", exAr: "أكتوبر لطيف." },
          { fr: "novembre", ar: "نوفمبر", pr: "نُوڤَانْبْر", ex: "Novembre est pluvieux.", exAr: "نوفمبر ممطر." },
          { fr: "décembre", ar: "ديسمبر", pr: "دِيسَانْبْر", ex: "Décembre, c'est Noël.", exAr: "ديسمبر هو الكريسماس." }
        ]
      },
      {
        id: "u6l3",
        title: "كلمات الوقت",
        fr: "Les mots du temps",
        icon: "⏰",
        desc: "اليوم، غداً، أمس، الصباح، والمساء.",
        tip: "aujourd'hui تنطق «أوجوردوي» وهي كلمة مركبة من trois كلمات.",
        items: [
          { fr: "aujourd'hui", ar: "اليوم", pr: "أُوجُورْدْوِي", ex: "Aujourd'hui, je suis content.", exAr: "اليوم أنا سعيد." },
          { fr: "demain", ar: "غداً", pr: "دُومَان", ex: "À demain !", exAr: "إلى الغد!" },
          { fr: "hier", ar: "أمس", pr: "إِيِير", ex: "Hier, j'ai mangé une pomme.", exAr: "أمس أكلت تفاحة." },
          { fr: "maintenant", ar: "الآن", pr: "مَانْتْنَان", ex: "Maintenant, on commence.", exAr: "الآن نبدأ." },
          { fr: "le matin", ar: "الصباح", pr: "لُو مَاتَان", ex: "Le matin, je bois du café.", exAr: "في الصباح أشرب القهوة." },
          { fr: "le soir", ar: "المساء", pr: "لُو سْوَار", ex: "Le soir, je lis.", exAr: "في المساء أقرأ." },
          { fr: "la semaine", ar: "الأسبوع", pr: "لَا سُومِين", ex: "Une semaine a sept jours.", exAr: "الأسبوع سبعة أيام." }
        ]
      }
    ]
  },
  {
    id: "u7",
    title: "في المدينة",
    fr: "En ville",
    icon: "🏙️",
    color: "#5bc0eb",
    desc: "الأماكن والاتجاهات عشان متتوهش.",
    lessons: [
      {
        id: "u7l1",
        title: "أماكن المدينة",
        fr: "Les lieux en ville",
        icon: "📍",
        desc: "المحطة، الفندق، الصيدلية، والمزيد.",
        tip: "في المدينة ستسمع دائماً: Où est…? = أين…؟",
        items: [
          { fr: "la gare", ar: "محطة القطار", pr: "لَا گَار", ex: "La gare est loin.", exAr: "المحطة بعيدة." },
          { fr: "l'hôtel", ar: "الفندق", pr: "لُوتِيل", ex: "L'hôtel est près.", exAr: "الفندق قريب." },
          { fr: "le restaurant", ar: "المطعم", pr: "لُو رِيسْتُورَان", ex: "Le restaurant est ouvert.", exAr: "المطعم مفتوح." },
          { fr: "le magasin", ar: "المتجر", pr: "لُو مَاجَازَان", ex: "Le magasin est grand.", exAr: "المتجر كبير." },
          { fr: "la pharmacie", ar: "الصيدلية", pr: "لَا فَارْمَاسِي", ex: "La pharmacie est ici.", exAr: "الصيدلية هنا." },
          { fr: "l'hôpital", ar: "المستشفى", pr: "لُوپِيتَال", ex: "L'hôpital est à droite.", exAr: "المستشفى على اليمين." },
          { fr: "la banque", ar: "البنك", pr: "لَا بَانك", ex: "La banque est fermée.", exAr: "البنك مغلق." },
          { fr: "l'école", ar: "المدرسة", pr: "لِيكُول", ex: "L'école est proche.", exAr: "المدرسة قريبة." },
          { fr: "la rue", ar: "الشارع", pr: "لَا رُو", ex: "La rue est calme.", exAr: "الشارع هادئ." },
          { fr: "la plage", ar: "الشاطئ", pr: "لَا پْلَاج", ex: "La plage est belle.", exAr: "الشاطئ جميل." }
        ]
      },
      {
        id: "u7l2",
        title: "السؤال عن الطريق",
        fr: "Demander son chemin",
        icon: "🧭",
        desc: "عبارات ستستخدمها في أي رحلة.",
        tip: "à droite يمين، à gauche يسار، tout droit على طول.",
        items: [
          { fr: "Où est la gare ?", ar: "أين محطة القطار؟", pr: "أُو إِيه لَا گَار", ex: "Excusez-moi, où est la gare ?", exAr: "عذراً، أين محطة القطار؟" },
          { fr: "Tournez à droite", ar: "انعطف يميناً", pr: "تُورْنِيه آ دْرْوَات", ex: "Tournez à droite après la banque.", exAr: "انعطف يميناً بعد البنك." },
          { fr: "Tournez à gauche", ar: "انعطف يساراً", pr: "تُورْنِيه آ گُوش", ex: "Tournez à gauche au feu.", exAr: "انعطف يساراً عند الإشارة." },
          { fr: "Tout droit", ar: "على طول", pr: "تُو دْرْوَا", ex: "Allez tout droit.", exAr: "اذهب على طول." },
          { fr: "C'est loin ?", ar: "هل هو بعيد؟", pr: "سِيه لْوَان", ex: "C'est loin d'ici ?", exAr: "هل هو بعيد من هنا؟" },
          { fr: "C'est près", ar: "إنه قريب", pr: "سِيه پْرِيه", ex: "Oui, c'est près.", exAr: "نعم، إنه قريب." },
          { fr: "Combien ça coûte ?", ar: "كم السعر؟", pr: "كُومْبْيَان سَا كُوت", ex: "Combien ça coûte, ce livre ?", exAr: "كم سعر هذا الكتاب؟" },
          { fr: "Je suis perdu(e)", ar: "أنا تائه / تائهة", pr: "جُو سْوِي پِيرْدُو", ex: "Aidez-moi, je suis perdu.", exAr: "ساعدوني، أنا تائه." }
        ]
      }
    ]
  },
  {
    id: "u8",
    title: "الأفعال والجمل",
    fr: "Les verbes essentiels",
    icon: "💬",
    color: "#ff7b54",
    desc: "أهم الأفعال والجمل اليومية.",
    lessons: [
      {
        id: "u8l1",
        title: "فعل être",
        fr: "Le verbe être",
        icon: "🧩",
        desc: "فعل «يكون»: أنا، أنت، هو، هي…",
        tip: "فعل être = يكون. أهم فعل في الفرنسية، احفظه جيداً!",
        items: [
          { fr: "Je suis", ar: "أنا أكون / أنا", pr: "جُو سْوِي", ex: "Je suis étudiant.", exAr: "أنا طالب." },
          { fr: "Tu es", ar: "أنت تكون", pr: "تُو إِيه", ex: "Tu es gentil.", exAr: "أنت لطيف." },
          { fr: "Il est", ar: "هو يكون", pr: "إِيل إِيه", ex: "Il est français.", exAr: "هو فرنسي." },
          { fr: "Elle est", ar: "هي تكون", pr: "إِيل إِيه", ex: "Elle est professeur.", exAr: "هي مدرسة." },
          { fr: "Nous sommes", ar: "نحن نكون", pr: "نُو سُوم", ex: "Nous sommes prêts.", exAr: "نحن مستعدون." },
          { fr: "Vous êtes", ar: "أنتم تكونون", pr: "ڤُوزِيت", ex: "Vous êtes ici.", exAr: "أنتم هنا." },
          { fr: "Ils sont", ar: "هم يكونون", pr: "إِيل سُون", ex: "Ils sont amis.", exAr: "هم أصدقاء." },
          { fr: "Elles sont", ar: "هنّ يكنّ", pr: "إِيل سُون", ex: "Elles sont contentes.", exAr: "هنّ سعيدات." }
        ]
      },
      {
        id: "u8l2",
        title: "فعل avoir",
        fr: "Le verbe avoir",
        icon: "🎒",
        desc: "فعل «يملك / عنده» مع الجوع والعطش.",
        tip: "avoir = يملك/عنده، ويُستخدم أيضاً للتعبير عن الجوع والعطش.",
        items: [
          { fr: "J'ai", ar: "عندي / أملك", pr: "جِيه", ex: "J'ai un chat.", exAr: "عندي قط." },
          { fr: "Tu as", ar: "عندك", pr: "تُو آ", ex: "Tu as raison.", exAr: "أنت محق." },
          { fr: "Il a", ar: "عنده", pr: "إِيل آ", ex: "Il a faim.", exAr: "هو جائع." },
          { fr: "Elle a", ar: "عندها", pr: "إِيل آ", ex: "Elle a soif.", exAr: "هي عطشانة." },
          { fr: "Nous avons", ar: "عندنا", pr: "نُوزَاڤُون", ex: "Nous avons le temps.", exAr: "عندنا وقت." },
          { fr: "Vous avez", ar: "عندكم", pr: "ڤُوزَاڤِيه", ex: "Vous avez un stylo ?", exAr: "هل عندكم قلم؟" },
          { fr: "Ils ont", ar: "عندهم", pr: "إِيلزُون", ex: "Ils ont deux enfants.", exAr: "عندهم طفلان." }
        ]
      },
      {
        id: "u8l3",
        title: "أفعال يومية",
        fr: "Les verbes du quotidien",
        icon: "🏃",
        desc: "آكل، أشرب، أذهب، أحب…",
        tip: "مع je تصبح الأفعال: je mange, je bois, je vais.",
        items: [
          { fr: "Je mange", ar: "آكل", pr: "جُو مَانْج", ex: "Je mange une pomme.", exAr: "آكل تفاحة." },
          { fr: "Je bois", ar: "أشرب", pr: "جُو بْوَا", ex: "Je bois de l'eau.", exAr: "أشرب الماء." },
          { fr: "Je vais", ar: "أذهب", pr: "جُو ڤِيه", ex: "Je vais au travail.", exAr: "أذهب إلى العمل." },
          { fr: "Je fais", ar: "أفعل / أصنع", pr: "جُو فِيه", ex: "Je fais du sport.", exAr: "أمارس الرياضة." },
          { fr: "Je parle", ar: "أتحدث", pr: "جُو پَارْل", ex: "Je parle français.", exAr: "أتحدث الفرنسية." },
          { fr: "J'aime", ar: "أحب", pr: "جِيم", ex: "J'aime la musique.", exAr: "أحب الموسيقى." },
          { fr: "Je veux", ar: "أريد", pr: "جُو ڤُو", ex: "Je veux un café.", exAr: "أريد قهوة." },
          { fr: "Je peux", ar: "أستطيع", pr: "جُو پُو", ex: "Je peux aider.", exAr: "أستطيع المساعدة." }
        ]
      }
    ]
  },
  {
    id: "u9",
    title: "الجسم والملابس",
    fr: "Le corps et les vêtements",
    icon: "👕",
    color: "#d98cff",
    desc: "أعضاء الجسم والملابس.",
    lessons: [
      {
        id: "u9l1",
        title: "أعضاء الجسم",
        fr: "Le corps",
        icon: "🫀",
        desc: "الرأس، اليد، القدم، والعيون.",
        tip: "les yeux جمع شاذ لـ l'œil (العين).",
        items: [
          { fr: "la tête", ar: "الرأس", pr: "لَا تِيت", ex: "J'ai mal à la tête.", exAr: "رأسي يؤلمني." },
          { fr: "la main", ar: "اليد", pr: "لَا مَان", ex: "Donne-moi la main.", exAr: "أعطني يدك." },
          { fr: "le pied", ar: "القدم", pr: "لُو پْيِيه", ex: "J'ai mal au pied.", exAr: "قدمي تؤلمني." },
          { fr: "le cœur", ar: "القلب", pr: "لُو كُور", ex: "Le cœur bat vite.", exAr: "القلب ينبض بسرعة." },
          { fr: "les yeux", ar: "العيون", pr: "لِيزْيُو", ex: "Elle a de beaux yeux.", exAr: "لديها عيون جميلة." },
          { fr: "la bouche", ar: "الفم", pr: "لَا بُوش", ex: "Ferme la bouche.", exAr: "أغلق فمك." },
          { fr: "le nez", ar: "الأنف", pr: "لُو نِيه", ex: "Le nez est rouge.", exAr: "الأنف أحمر." },
          { fr: "l'oreille", ar: "الأذن", pr: "لُورِيه", ex: "J'écoute avec mes oreilles.", exAr: "أسمع بأذني." }
        ]
      },
      {
        id: "u9l2",
        title: "الملابس",
        fr: "Les vêtements",
        icon: "🧥",
        desc: "من القميص إلى الحذاء.",
        tip: "les chaussures دائماً جمع، مثل «الأحذية».",
        items: [
          { fr: "le pantalon", ar: "البنطلون", pr: "لُو پَانْتَالُون", ex: "Le pantalon est noir.", exAr: "البنطلون أسود." },
          { fr: "la chemise", ar: "القميص", pr: "لَا شُومِيز", ex: "La chemise est blanche.", exAr: "القميص أبيض." },
          { fr: "la robe", ar: "الفستان", pr: "لَا رُوب", ex: "La robe est jolie.", exAr: "الفستان جميل." },
          { fr: "les chaussures", ar: "الأحذية", pr: "لِيه شُوسُور", ex: "Les chaussures sont neuves.", exAr: "الأحذية جديدة." },
          { fr: "le chapeau", ar: "القبعة", pr: "لُو شَاپُو", ex: "Le chapeau est grand.", exAr: "القبعة كبيرة." },
          { fr: "la veste", ar: "السترة", pr: "لَا ڤِيسْت", ex: "La veste est chaude.", exAr: "السترة دافئة." },
          { fr: "les lunettes", ar: "النظارة", pr: "لِيه لُونِيت", ex: "Je porte des lunettes.", exAr: "أرتدي نظارة." }
        ]
      }
    ]
  }
];

/* ---------- الأبجدية الفرنسية ---------- */
const ALPHABET = [
  { letter: "A", name: "آ", word: "Avion", wordAr: "طائرة" },
  { letter: "B", name: "بيه", word: "Ballon", wordAr: "كرة" },
  { letter: "C", name: "سيه", word: "Chat", wordAr: "قط" },
  { letter: "D", name: "ديه", word: "Dauphin", wordAr: "دلفين" },
  { letter: "E", name: "أُو", word: "Éléphant", wordAr: "فيل" },
  { letter: "F", name: "إِف", word: "Fromage", wordAr: "جبن" },
  { letter: "G", name: "جيه", word: "Gâteau", wordAr: "كيك" },
  { letter: "H", name: "آش", word: "Hôtel", wordAr: "فندق" },
  { letter: "I", name: "إِي", word: "Île", wordAr: "جزيرة" },
  { letter: "J", name: "جِي", word: "Jardin", wordAr: "حديقة" },
  { letter: "K", name: "كَا", word: "Kangourou", wordAr: "كنغر" },
  { letter: "L", name: "إِل", word: "Lion", wordAr: "أسد" },
  { letter: "M", name: "إِم", word: "Maison", wordAr: "منزل" },
  { letter: "N", name: "إِن", word: "Nuage", wordAr: "سحابة" },
  { letter: "O", name: "أُو", word: "Orange", wordAr: "برتقالة" },
  { letter: "P", name: "پيه", word: "Poisson", wordAr: "سمكة" },
  { letter: "Q", name: "كُو", word: "Quatre", wordAr: "أربعة" },
  { letter: "R", name: "إِر", word: "Rouge", wordAr: "أحمر" },
  { letter: "S", name: "إِس", word: "Soleil", wordAr: "شمس" },
  { letter: "T", name: "تِيه", word: "Table", wordAr: "طاولة" },
  { letter: "U", name: "أُو", word: "Univers", wordAr: "كون" },
  { letter: "V", name: "ڤيه", word: "Voiture", wordAr: "سيارة" },
  { letter: "W", name: "دُوبْلُو ڤيه", word: "Wagon", wordAr: "عربة قطار" },
  { letter: "X", name: "إِكْس", word: "Xylophone", wordAr: "زيلوفون" },
  { letter: "Y", name: "إِيجْرِيك", word: "Yaourt", wordAr: "زبادي" },
  { letter: "Z", name: "زِيد", word: "Zèbre", wordAr: "حمار وحشي" }
];

window.COURSE = COURSE;
window.ALPHABET = ALPHABET;
