// This file is required for Expo/React Native SQLite migrations - https://orm.drizzle.team/quick-sqlite/expo

import journal from './meta/_journal.json';
import m0000 from './0000_hesitant_klaw.sql';
import m0001 from './0001_pocket_budget_refresh.sql';
import m0002 from './0002_custom_categories.sql';
import m0003 from './0003_loans.sql';
import m0004 from './0004_app_preferences.sql';
import m0005 from './0005_currency_preference.sql';
import m0006 from './0006_theme_preference.sql';

export default {
  journal,
  migrations: {
    m0000,
    m0001,
    m0002,
    m0003,
    m0004,
    m0005,
    m0006,
  },
};
