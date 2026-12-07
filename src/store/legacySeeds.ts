// Signatures of the original v1 itinerary and IDs of its seeded reminders.
export const legacyDaySignatures: Record<string, number> = {"d1":119599969,"d2":204645334,"d3":212999207,"d4":3444686295,"d5":1043953900,"d6":3741455169,"d7":4178517001};
export const legacyReminderIds = new Set<string>(["r-flight-checkin","r-vjw","r-nintendo","r-klook","r-kkday","r-kobe-beef","r-baggage","r-insurance","r-medicine","r-esim","r-yen","r-tax-free","r-socks","r-towel","r-layers","r-prepaid","r-raw","r-kix-return"]);
export const daySignature = (day: unknown) => {
 let hash = 2166136261;
 for (const char of JSON.stringify(day)) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
 return hash >>> 0;
};
export const legacyItemIds = new Set<string>(["d1-01","d1-02","d1-03","d1-04","d1-05","d1-06","d1-07","d1-08","d1-09","d1-10","d2-01","d2-04","d2-02","d2-05","d2-03","d2-06","d2-07","d2-08","d2-09","d2-10","d2-11","d2-12","d3-01","d3-02","d3-03","d3-04","d3-05","d3-06","d3-07","d3-08","d3-09","d3-10","d3-11","d4-01","d4-02","d4-03","d4-04","d4-05","d4-06","d4-07","d4-08","d4-09","d4-10","d4-11","d5-01","d5-02","d5-03","d5-04","d5-05","d5-06","d5-07","d5-08","d5-09","d5-10","d5-11","d6-01","d6-02","d6-03","d6-04","d6-05","d6-06","d6-07","d6-08","d6-09","d6-10","d6-11","d7-01","d7-02","d7-03","d7-a1","d7-a2","d7-a3","d7-a4","d7-a5","d7-a6","d7-b1","d7-b2","d7-b3","d7-b4","d7-b5","d7-10","d7-11"]);
