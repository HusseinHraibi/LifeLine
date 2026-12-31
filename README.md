# Lifeline

Lifeline is a blood donation coordination web app for Lebanon. It brings blood requests into one place so people can see the blood type, hospital, area, and units needed.

**Hussein Hraibi** · Solo project · **CSCI426 Advanced Web Programming** · Lebanese International University, Beirut · Phase 2

[Live frontend on Netlify](https://lifeline-csci426.netlify.app/)

## Features

- Visitors can browse and filter requests and check potential red blood cell compatibility.
- Signed-in users can create, edit, fulfill, cancel, and delete their own requests. They can submit or withdraw offers, accept or decline offers on their requests, and coordinate privately after acceptance.
- The user dashboard shows requests, incoming and submitted offers, and support inquiries. The admin dashboard manages regular accounts, requests, offers, and support replies.

Demo requests use fictional data. Users arrange and confirm donations outside Lifeline. The app provides a compatibility estimate and keeps support messages inside Lifeline.

## Technology

React, React Router, and Axios on the frontend. Node.js, Express, mysql2, MySQL, and bcrypt on the backend. MySQL stores related users, requests, offers, support messages, and login sessions. Express checks roles and ownership on protected routes.

## Run locally

1. Install Node.js 24, npm, and XAMPP. Start Apache and MySQL in XAMPP. In [phpMyAdmin](http://localhost/phpmyadmin/), create `lifeline_csci426_db` and import [the schema](backend/database/schema.sql) into it.
2. In phpMyAdmin, create a MySQL account for host `127.0.0.1` and grant it `SELECT`, `INSERT`, `UPDATE`, and `DELETE` on `lifeline_csci426_db`. Run these commands from the repository root. Skip `Copy-Item` if `backend/.env` already exists. Edit only `backend/.env` to set `DB_USER` and `DB_PASSWORD` and check the MySQL port.

   ```powershell
   Copy-Item backend/.env.example backend/.env
   npm.cmd ci
   npm.cmd --prefix backend ci
   ```

3. Start the API in one terminal and the frontend in another.

   ```powershell
   npm.cmd --prefix backend start
   ```

   ```powershell
   npm.cmd start
   ```

4. Open [Lifeline](http://localhost:3000). Visit [the API health endpoint](http://localhost:5000/api/health) to check the database connection.

Run `npm.cmd --prefix backend run create-admin` to create an administrator using interactive prompts. Then run `npm.cmd --prefix backend run db:seed-demos` to load optional demo requests. For an existing database, back it up and run `npm.cmd --prefix backend run db:setup` with a database account that can update the schema. Run `npm.cmd run build` for a production frontend build. On macOS or Linux, use `cp` and `npm` in place of `Copy-Item` and `npm.cmd`.

## Screenshots

### Sign-in

![Lifeline sign-in page](docs/screenshots/phase-2-login.png)

### Blood requests

![Blood requests page with fictional requests, filters, and compatibility buttons](docs/screenshots/phase-2-blood-requests.png)

## Acknowledgments

- The project uses Create React App and follows examples from the LIU CSCI426 course.
- [Source Sans 3 by Adobe](https://github.com/adobe-fonts/source-sans) is distributed with its [SIL Open Font License](src/assets/fonts/LICENSE.md).
- Blood-type reference. [American Society of Hematology](https://www.hematology.org/Resources/Patients/Blood-Basics/Blood-Banking-and-Donation/Blood-Safety-and-Matching)
- Hospital names used in the optional demo data. [American University of Beirut](https://www.aub.edu.lb/), [Hôtel-Dieu de France](https://www.hdf.usj.edu.lb/en/contact-us), [Saint George Hospital](https://www.stgeorgehospital.org/).
