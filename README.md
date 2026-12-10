# DTR Backend

Express + MongoDB API and Excel workbook generator for the DTR Automation app.

## Repository locations

| Area | Path |
| --- | --- |
| Backend (this repository) | `C:\Projects\NodeJs\DTR\DTR-Backend` |
| Frontend | `C:\Projects\React\DTR\frontend` |
| Separate local backend copy | `C:\Projects\React\DTR\backend` |

Edit and run the backend from `C:\Projects\NodeJs\DTR\DTR-Backend`. The `backend/` folder under `C:\Projects\React\DTR` is a separate local copy with its own `package.json`; it is not this active backend.

The frontend is its own Git repository and does not track this backend. Run `git status` here, not in `frontend/`.

## Commands

Run from `C:\Projects\NodeJs\DTR\DTR-Backend`:

- `npm install` - install dependencies.
- `npm run dev` - watched API on port 3000.
- `npm start` - run the API without watch mode.
- `npm run check` - syntax-check source files and tests.
- `npm test` - run the backend test suite.
- `npm run migrate:mysql-to-mongodb` - run the legacy data migration.

## DTR workbook export

Workbook generation lives in `src/export/workbook.js`:

- `populateDtrSheet` writes the DTR tab.
- `populateOtSheet` writes overtime rows.
- `populateLeaveSheet` writes the leave form.
- `generateTaskWorkbook` writes the accomplishments workbook.
- `generateOvertimeActivityWorkbook` writes the standalone Overtime Activity workbook from saved OT buckets for workdays and the full clock-in/out window for rest days, with the actual clock-out, saved application, task lines, and remarks.

The DTR template is `templates/dtr-template.xlsx`; the overtime activity template is `templates/overtime-activity-template.xlsx`. Day-type labels are in `src/constants/messages.js`.

The standalone workbook is served by `GET /api/periods/:id/export/overtime`. Workday `Time Spent` values come from the saved OT buckets, and their `Start Time` is the saved clock-in plus the 8-hour regular threshold and saved break; rest-day values use the full clock-in/out window. The saved clock-out remains the `End Time`. The `Application` column comes from the daily entry’s `application` field, which defaults to `Credits & Collection System`; legacy or blank values fall back to that default.

Current DTR day-type behavior:

- Consecutive `LEAVE` and `ABSENT` days are merged into one band from column `C` through `P`.
- `LEAVE` and `ABSENT` rows do not write TIME OUT, SHIFT SCHEDULE, or stored hour values, even when a saved record still has stale clock values.
- Blank `REST DAY` and blank `HOLIDAY` rows are also merged; worked rest days and worked holidays keep their times.

Backend changes are only visible after the API is restarted or redeployed. A running frontend does not regenerate the workbook itself.

## Verification

- `npm test`
- `npm run check`

Before deploying, confirm the API process or container was restarted after the change.
