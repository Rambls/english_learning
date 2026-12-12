/**
 * Vocabulary Trainer: progress sync for a Google Sheet.
 *
 * Setup (once): in the sheet open Extensions > Apps Script, paste this file,
 * Project Settings > Script properties > add SYNC_TOKEN (any long random text),
 * Deploy > New deployment > Web app: Execute as "Me", Who has access "Anyone".
 * Copy the Web app URL into the app (Settings > Sync back) together with the same token.
 *
 * The script only updates the "Learning" and "Learned" columns of rows it can match by the
 * "English" column. It never adds, deletes or reorders rows.
 */

var COLUMN_ENGLISH = 'english';
var COLUMN_LEARNING = 'learning';
var COLUMN_LEARNED = 'learned';

/** Connectivity check: the app calls this to test the URL. Reveals nothing about the sheet. */
function doGet() {
  return json_({ ok: true, service: 'vocabulary-sync', version: 1 });
}

function doPost(e) {
  try {
    var payload = JSON.parse(e.postData.contents);
    var token = PropertiesService.getScriptProperties().getProperty('SYNC_TOKEN');
    if (!token || payload.token !== token) return json_({ ok: false, error: 'unauthorized' });
    if (!payload.rows || !payload.rows.length) return json_({ ok: false, error: 'empty' });

    var sheet = pickSheet_(SpreadsheetApp.getActiveSpreadsheet(), payload.gid);
    if (!sheet) return json_({ ok: false, error: 'sheet-not-found' });

    var range = sheet.getDataRange();
    var values = range.getValues();
    var result = updateValues_(values, payload.rows);
    if (result.error) return json_({ ok: false, error: result.error });

    // Write back only the two progress columns, so formulas and formatting elsewhere stay untouched.
    var rowCount = values.length - 1;
    var cols = [result.learningCol, result.learnedCol];
    for (var i = 0; i < cols.length; i++) {
      if (cols[i] < 0 || rowCount < 1) continue;
      var column = [];
      for (var r = 1; r < values.length; r++) column.push([values[r][cols[i]]]);
      sheet.getRange(2, cols[i] + 1, rowCount, 1).setValues(column);
    }
    return json_({ ok: true, updated: result.updated, unchanged: result.unchanged, missing: result.missing });
  } catch (err) {
    return json_({ ok: false, error: 'server' });
  }
}

/** Sheet with the given tab id (gid), or the first sheet when none is given. */
function pickSheet_(spreadsheet, gid) {
  var sheets = spreadsheet.getSheets();
  if (gid === undefined || gid === null || gid === '') return sheets[0];
  for (var i = 0; i < sheets.length; i++) {
    if (String(sheets[i].getSheetId()) === String(gid)) return sheets[i];
  }
  return null;
}

/**
 * Pure logic (no Google services): applies rows [{ en, learning, learned }] to a 2D array of cells
 * whose first row is the header. Mutates `values`; returns counts and the column positions.
 */
function updateValues_(values, rows) {
  var header = values[0].map(function (h) {
    return String(h).trim().toLowerCase();
  });
  var englishCol = header.indexOf(COLUMN_ENGLISH);
  var learningCol = header.indexOf(COLUMN_LEARNING);
  var learnedCol = header.indexOf(COLUMN_LEARNED);
  if (englishCol < 0 || (learningCol < 0 && learnedCol < 0)) return { error: 'columns-not-found' };

  var rowByWord = {};
  for (var r = 1; r < values.length; r++) {
    var key = String(values[r][englishCol]).trim().toLowerCase();
    if (key && !(key in rowByWord)) rowByWord[key] = r;
  }

  var updated = 0;
  var unchanged = 0;
  var missing = [];
  rows.forEach(function (row) {
    var line = rowByWord[String(row.en).trim().toLowerCase()];
    if (line === undefined) {
      missing.push(row.en);
      return;
    }
    var changed = false;
    if (learningCol >= 0 && values[line][learningCol] !== !!row.learning) {
      values[line][learningCol] = !!row.learning;
      changed = true;
    }
    if (learnedCol >= 0 && values[line][learnedCol] !== !!row.learned) {
      values[line][learnedCol] = !!row.learned;
      changed = true;
    }
    if (changed) updated++;
    else unchanged++;
  });
  return { updated: updated, unchanged: unchanged, missing: missing, learningCol: learningCol, learnedCol: learnedCol };
}

function json_(object) {
  return ContentService.createTextOutput(JSON.stringify(object)).setMimeType(ContentService.MimeType.JSON);
}
