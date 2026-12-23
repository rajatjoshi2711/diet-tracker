import type { MealType } from "@/lib/meals";

/**
 * Ready-made items shown as tags for each meal.
 * Add names in quotes, separated by commas. Order matters only until
 * usage counts take over. New names are loaded on the next deploy or restart.
 */
export const STARTER_ITEMS: Record<MealType, string[]> = {
  // नाश्ता
  breakfast: [
    "Dryfruits",
    "दूध",
    "ताक",
    "दही",
    "पोळी",
    "अंजीर",
    "पेरू",
    "सीताफळ",
    "पोहे",
    "शेवयांचा उपमा",
    "टोफू",
    "ढोकळा",
    "इडली-सांबार",
    "थालीपीठ",
  ],
  // दुपारचे जेवण
  lunch: [
    "पोळी",
    "गवारीची भाजी",
    "कोबीची भाजी",
    "फ्लॉवरची भाजी",
    "मशरूमची भाजी",
    "भेंडीची भाजी",
    "बटाट्याची भाजी",
    "काकडी",
    "गाजर",
    "मखाना",
    "आमटी-भात",
    "ताक",
  ],
  // रात्रीचे जेवण
  dinner: [
    "पालक पराठे",
    "मुळ्याचे पराठे",
    "मेथीचे पराठे",
    "शेवग्याचे सूप",
    "कॉर्न-गाजर-घेवडा पुलाव",
    "सोया चाप",
    "पावभाजी",
    "डोसा",
    "इडली-सांबार",
    "मशरूम टिक्का",
    "कोशिंबीर",
    "ब्रोकोली सँडविच",
    "थालीपीठ",
    "भाकरी",
    "पिठलं",
  ],
};
