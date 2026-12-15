# PawLog

A pet health tracker that helps owners log their pets' daily health and catch problems early with machine learning.

## Authors

- [Eleah Burman](https://github.com/EleahBurman)
- [Bryan James](https://github.com/BryanSJamesDev)

## Class

[CS5610 Web Development, Northeastern University](https://johnguerra.co/classes/webDevelopment_online_fall_2026/)

## Project Objective

Pet health problems often start small, like a dog eating a little less for a few days, and owners tend to notice only once it's serious. PawLog keeps a daily record of each pet's food, water, activity, weight, and symptoms. A logistic regression model compares each day to that pet's own normal and flags entries that may need attention, so owners get an early warning and a clear history to show their vet.

PawLog also keeps pet profiles and a care schedule for meds, vaccines, and vet visits, with a dashboard of upcoming and overdue tasks.

Alerts are not veterinary advice.

## Design Document

[PawLog Design Document (PDF)](design/PawLog-Design-Document.pdf)

Includes the project description, user personas, user stories, and design mockups.

## Screenshot

![PawLog Health Alerts page after retraining, with a Needs attention card for Jake that shows the vet's phone number](images/alerts.png)

## Live Site

[PawLog](https://pawlog-c6n1.onrender.com/)

## YouTube Link

Please see our walk-through of our website at the following YouTube Link:
[YouTube](https://www.youtube.com/watch?v=a7bl8pQSmzg)

## What's New in the Final Project

For the final project, we iterated on PawLog with usability, accessibility, and design in mind.

### Usability study

We watched first-time users try the live app and fixed what slowed them down. Each of us ran sessions with 3 participants.

- [Eleah Burman's Usability Report](https://docs.google.com/document/d/1lQIjUO7Kv8ab0oInLxQ_88cCMhLxGRt8ECFDGeljlDc/edit?usp=sharing)
- [Bryan James's Usability Report](https://drive.google.com/file/d/1e5BxAXZvefvSlDgNnBzNcelqEr8Bm9YZ/view)

Changes we made from the study:

- **Pet dropdown on Log Today:** pick a saved pet instead of typing the name; the species fills in for you
- **More symptoms:** sneezing, limping, and itching, plus an "Other symptoms" box for anything not listed
- **Clearer forms:** required fields are marked, every error shows at once, and future dates are blocked
- **Retraining that reports back:** after retraining, each pet gets a card with its chance before and after, what stood out, and a next step, plus a tap-to-call link to the pet's vet
- **Styled delete dialog:** one shared `<dialog>` replaces the browser's confirm popup on History, Pets, and Care
- **Easier start:** How to Use begins with adding a pet, and Log Today shows a hint if you have none

### Accessibility

- 100 on Lighthouse accessibility, desktop and mobile
- Text colors darkened to pass contrast (at least 4.5:1)
- Buttons and nav links are at least 40px tall, and the nav wraps on small screens
- The whole app works with just the keyboard, using real buttons and semantic HTML (one `header`, `nav`, `main`, and `h1` per page)

### Fonts and colors

- **Poppins** for headings: round and friendly, so a health app feels warm
- **Inter** for body text, forms, and tables: made for screens and easy to read small
- **Palette:** navy `#1e3a8a` (brand), blue `#1d6fa8` (links and highlights), red `#c0272d` (needs attention and delete), amber `#b45309` (warning), green `#1f7a52` (healthy), gray `#4b5563` (muted text)

## Features

- **Daily health log:** pick a saved pet, log food, water, exercise, weight, 8 symptoms, and an optional "Other symptoms" note
- **Health history:** edit, delete, and filter entries by pet, date range, and symptom
- **ML health alerts:** each entry gets a probability that it needs attention; owners mark alerts as a real problem or a false alarm, and retraining shows what changed for each pet with a next step
- **Pet profiles:** name, species, breed, birth date, weight, and vet name and phone
- **Care schedule:** meds, vaccines, and vet visits with repeat schedules and an upcoming/overdue dashboard
- **Accounts:** register and log in with Passport; each user only sees their own pets and entries

## Machine Learning

A logistic regression model written from scratch in JavaScript and trained with gradient descent. No ML library is used.

- **Features (13 per entry):** how far food, water, activity, and weight are from the pet's normal (its last 14 entries), eight symptom flags, and the number of low-food days in a row
- **Training data:** 1,500 labeled synthetic entries (50 pets × 30 days) with sick spells and 5% label noise
- **Owner feedback:** "real problem" and "false alarm" answers count 10 times as much when retraining, and stay out of the test set so the score stays honest
- **Results:** about 93% accuracy on a 20% test split the model never saw during training (the split uses a fixed seed, so the score stays steady between retrains)

## Tech Stack

- **Frontend:** React (hooks), React Router, Fetch API, PropTypes
- **Backend:** Node.js, Express
- **Database:** MongoDB (native Node.js driver)
- **Authentication:** Passport (passport-local), express-session, bcrypt
- **Quality:** ESLint, Prettier, Node's built-in test runner, Lighthouse

## Instructions to Build

### Requirements

- [Node.js](https://nodejs.org/) 20 or newer
- A [MongoDB Atlas](https://www.mongodb.com/atlas) database (the free tier works)

### 1. Clone the repo

```
git clone https://github.com/BryanSJamesDev/pawlog.git
cd pawlog
```

### 2. Set up the backend

```
cd backend
npm install
cp .env.example .env
```

Open `.env` and fill in:

- `MONGO_URI`: your MongoDB connection string
- `SESSION_SECRET`: any long random string. To make one, run:

```
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### 3. Add data and train the model

```
npm run seed
npm run train
```

`seed` adds 1,500 synthetic health entries. `train` trains the model on them and saves it to the database.

To also add 200 sample pets and 1,200 care tasks, run this from the `backend` folder:

```
node seed/seedPetsAndTasks.js
```

It only replaces sample data, and never touches real accounts.

### 4. Start the backend

```
npm run dev
```

The API runs at `http://localhost:3000`.

### 5. Start the frontend

In a second terminal, from the `pawlog` folder:

```
cd frontend
npm install
npm run dev
```

Then open the link it prints.

### Run the tests

From the `backend` folder:

```
npm test
```

## License

[MIT](LICENSE)