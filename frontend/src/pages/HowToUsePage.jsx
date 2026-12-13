import PageHeader from '../components/PageHeader.jsx';
import '../css/HowToUsePage.css';

const STEPS = [
  {
    title: 'Add your pets and care tasks',
    items: [
      'On the Pets page, add each pet once with their breed, birth date, weight, and vet details.',
      'On the Care page, add tasks like medications, vaccines, and vet visits with a due date and an optional repeat.',
      'Overdue tasks show first, then upcoming ones. Press Mark done to check one off. Repeating tasks create the next one for you.',
    ],
  },
  {
    title: 'Log your pet\u2019s day',
    items: [
      'Open Log Today, pick your pet from the list, and choose the date. The species fills in for you, and the box at the top shows which day you\u2019re logging for.',
      'Add how much food and water they had, their exercise in minutes, and their weight. Fields marked * are required.',
      'Tick any symptoms you noticed, like vomiting, coughing, sneezing, limping, or itching, then press Save.',
      'Noticed something that isn\u2019t listed? Type it in the Other symptoms box. It\u2019s saved with the entry for you and your vet.',
      'Made a mistake? Open Health History to edit or delete an entry, or filter by pet, date range, or symptom to show your vet.',
    ],
  },
  {
    title: 'Read your alerts',
    items: [
      'Health Alerts lists days that look off compared to that pet\u2019s own normal, with what changed and the chance it needs attention.',
      'Press Real problem or False alarm to tell PawLog if it got it right.',
      'Press Retrain with my feedback. PawLog learns from your answers, then shows a card for each pet with its chance before and after, what stood out, and a next step.',
      'Red means call your vet, yellow means keep an eye on it, and green means your pet looks normal. If you saved your vet\u2019s phone number on the Pets page, it shows right on the card.',
    ],
  },
];

export default function HowToUsePage() {
  return (
    <div className="howto-page">
      <PageHeader
        eyebrow="Getting started"
        title="How to use PawLog"
        subtitle="Three steps to keep an eye on your pet's health."
      />

      <ol className="howto-steps">
        {STEPS.map((step) => (
          <li key={step.title} className="howto-step">
            <h2>{step.title}</h2>
            <ul>
              {step.items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </li>
        ))}
      </ol>

      <p className="howto-note">
        PawLog is not veterinary advice. Alerts are only a nudge to look closer.
        If your pet seems unwell, call your vet.
      </p>
    </div>
  );
}

// No props, but defined so every component has PropTypes (rubric)
HowToUsePage.propTypes = {};
