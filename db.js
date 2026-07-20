// ===========================================================
// db.js — Offline-first local data layer
//
// Ships on localStorage so the app works with zero setup in any
// browser or WebView. Data is structured exactly like it would be
// in SQLite tables (categories / equipment / settings), so this
// file is a drop-in swap point: replace the get/set bodies with
// @capacitor-community/sqlite calls to move to a real on-device
// SQLite database without touching app.js. See README.md.
// ===========================================================

const DB_KEY = 'eqm_database_v1';

const DEFAULT_CATEGORIES = [
  { id: 'cat_water_filter',   nameKey: 'catWaterFilter',    name: 'Water Filter',      icon: '💧' },
  { id: 'cat_ips_battery',    nameKey: 'catIpsBattery',     name: 'IPS Battery',       icon: '🔋' },
  { id: 'cat_ac',             nameKey: 'catAc',             name: 'Air Conditioner',   icon: '❄️' },
  { id: 'cat_washing_machine',nameKey: 'catWashingMachine', name: 'Washing Machine',   icon: '🌀' },
  { id: 'cat_fridge',         nameKey: 'catFridge',         name: 'Refrigerator',      icon: '🧊' },
  { id: 'cat_other',          nameKey: 'catOther',          name: 'Other Equipment',   icon: '🛠️' },
];

function uid(prefix){
  return (prefix||'id') + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2,8);
}

function todayISO(){
  return new Date().toISOString().slice(0,10);
}

function seedDB(){
  return {
    categories: DEFAULT_CATEGORIES,
    equipment: [],
    settings: {
      language: 'bn',
      pinEnabled: false,
      pin: null,
      fingerprintEnabled: false,
      autoBackup: false,
      licenseActive: false,
      licenseKey: null,
      trialStart: todayISO(),
      trialDays: 15,
    }
  };
}

const DB = {
  load(){
    try{
      const raw = localStorage.getItem(DB_KEY);
      if(!raw) { const seeded = seedDB(); this.save(seeded); return seeded; }
      const parsed = JSON.parse(raw);
      // guard against missing fields after app updates
      const seed = seedDB();
      parsed.categories = parsed.categories || seed.categories;
      parsed.equipment = parsed.equipment || [];
      parsed.settings = Object.assign(seed.settings, parsed.settings || {});
      return parsed;
    }catch(e){
      console.error('DB load failed, reseeding', e);
      const seeded = seedDB();
      this.save(seeded);
      return seeded;
    }
  },
  save(data){
    try{
      localStorage.setItem(DB_KEY, JSON.stringify(data));
      return true;
    }catch(e){
      console.error('DB save failed (storage full?)', e);
      return false;
    }
  }
};
