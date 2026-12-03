import { google } from 'googleapis';

export default async function handler(req, res) {
  try {
    const refreshToken = process.env.GOOGLE_REFRESH_TOKEN?.trim();
    const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();

    const oauth2Client = new google.auth.OAuth2(
      clientId,
      clientSecret,
      'http://localhost'
    );

    oauth2Client.setCredentials({
      refresh_token: refreshToken,
    });

    const sheets = google.sheets({ version: 'v4', auth: oauth2Client });

    // Παράλληλη ανάκτηση δεδομένων και από τα 2 spreadsheets για μέγιστη ταχύτητα
    const [mainResponse, phonesResponse] = await Promise.all([
      sheets.spreadsheets.values.batchGet({
        spreadsheetId: process.env.STORES_SPREADSHEET_ID,
        ranges: ['Καταστήματα!A1:Z', 'Εγκαταστάσεις!A1:Z'],
      }),
      sheets.spreadsheets.values.batchGet({
        spreadsheetId: process.env.PHONES_SPREADSHEET_ID || '1zp93p5JHDi-ynuYWInOs6uQI7xjO9bw3jxxox85JqHY',
        ranges: ['ΚΑΤΑΣΤΗΜΑΤΑ ΟΜΙΛΟΥ!A1:Z', 'Κέντρα Διανομής!A1:Z'],
      }),
    ]);

    // Εξαγωγή κύριων δεδομένων
    const mainRanges = mainResponse.data.valueRanges || [];
    const stores = mainRanges[0]?.values || [];
    const facilities = mainRanges[1]?.values || [];

    // Εξαγωγή & Mapping τηλεφώνων
    const phoneRanges = phonesResponse.data.valueRanges || [];
    const storesPhonesRows = phoneRanges[0]?.values || [];
    const warehousesPhonesRows = phoneRanges[1]?.values || [];

    const storePhonesMap = {};
    for (const row of storesPhonesRows) {
      const key = row[1]?.trim();
      if (key) {
        storePhonesMap[key] = row[6] ?? null;
      }
    }

    const warehousesPhonesMap = {};
    for (const row of warehousesPhonesRows) {
      const key = row[0]?.trim();
      if (key) {
        warehousesPhonesMap[key] = row[8] ?? null;
      }
    }

    return res.status(200).json({
      success: true,
      items: {
        stores,
        facilities,
      },
      phones: {
        stores: storePhonesMap,
        facilities: warehousesPhonesMap,
      },
    });
  } catch (error) {
    console.error('Google Sheets API Error:', error);
    return res.status(500).json({
      success: false,
      error: error.message,
    });
  }
}
