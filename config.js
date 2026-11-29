// ============================================================
//  NASTAVENÍ HRY – tady upravujete vše potřebné
// ============================================================
window.HRA_CONFIG = {
  // Kdo první vstoupí (zadá jméno), spustí všem odpočet CEKANI_MIN minut.
  // Spustit ho jde nejdřív v BRANA_OD – kdyby někdo odkaz otevřel dřív, uvidí jen „brána zatím spí“.
  BRANA_OD: "2026-12-24T15:00:00+01:00",
  CEKANI_MIN: 90,

  // Název ostré hry. Změnou názvu začnete úplně novou hru od nuly.
  GAME_ID: "vanoce",

  // Testování: k odkazu přidejte &test=skritek → hraje se v oddělené zkušební hře TEST_GAME_ID
  // (ostrou hru to nezmění) a odpočet se přeskočí. S &cekani=2 se vyzkouší odpočet 2 minuty.
  TEST_KEY: "skritek",
  TEST_GAME_ID: "test6",

  // Smazání postupu hry: adresa ...?reset=mistera-reset
  RESET_KEY: "mistera-reset",

  // Hráči: každý má v SMS vlastní odkaz ...?h=KÓD (kódy jsou v NAVOD.md).
  // Tady jsou kódy jen zašifrované, aby si je nikdo nepřečetl.
  // role "dite" = dědic (smí vzít lampu a otevřít truhlu), "dospely" = strážce rodu.
  // kus = který kousek nápovědy hráč vidí (děti 0 a 1).
  HRACI: {
    "e4f4797e6248e30dce39482732b9a88e84f347a9ab240b080092de7f4d17f881": { role: "dite",    kus: 0 },
    "a8e7fa4a083d8d1e7343de3bee0eb92bdc80269099bdb201e8f3fcfd6c9a2f22": { role: "dite",    kus: 1 },
    "6b79da492250a43a5cf4595e6adb160fd50f476ba1b3bd8fffd04956fcbe1070": { role: "dospely", kus: 2 },
    "8d325da936814dfa5e0ac4890d676ec0905b6b6b387515c51a9b08ff7e9f0e4e": { role: "dospely", kus: 3 }
  },

  // Text na úvodní obrazovce s odpočtem
  PRANI: "Veselé Vánoce! 🎄",

  // Připojení k Firebase (návod v NAVOD.md). Dokud je zde null, hra běží
  // v testovacím režimu – synchronizuje se jen mezi okny jednoho prohlížeče.
  firebase: {
    apiKey: "AIzaSyB-lq36jf-z8-v5UhCrrF5ihI6Mesoc4LE",
    authDomain: "zamcene-sidlo.firebaseapp.com",
    databaseURL: "https://zamcene-sidlo-default-rtdb.europe-west1.firebasedatabase.app",
    projectId: "zamcene-sidlo",
    appId: "1:143029221170:web:573e33151f61fba5ac492b"
  }
};
