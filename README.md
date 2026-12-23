# Careplan Compass

Build a fully functional web application called "AI-Based Healthcare Assistance Platform".

Follow the complete project concept in my attached healthcare project PDF (also attached: my AI health care PPTX presentation).

IMPORTANT: This must be a functional full-stack application, not just a static UI.

Technology:
- React + TypeScript
- Tailwind CSS
- Supabase authentication
- Supabase PostgreSQL database
- Secure backend functions for AI integration
- Gemini API for AI-generated patient summaries

Implement these modules:

1. Doctor authentication and dashboard.
2. Patient authentication and dashboard.
3. Patient registration and medical history.
4. Doctor-created prescriptions and care plans.
5. Patient medication tracking (taken, missed, delayed).
6. Daily symptom and meal logging.
7. Health measurements and wearable data entry.
8. AI analysis comparing patient updates against doctor-prescribed care plans.
9. Doctor reports with health trends, missing information and warning flags.
10. PDF report generation.

Create proper database tables and relationships. Implement authentication, role-based access control and secure patient data access.

Use synthetic data for demonstration.

Every button, form, chart and dashboard must work with actual stored data.

AI must not independently diagnose, prescribe or change treatment. It must provide decision-support summaries for doctor review.

Build the complete patient-to-doctor workflow:

Doctor registers patient → Doctor creates care plan → Patient records daily updates → AI analyses information → Doctor reviews report.

Prioritize working functionality over visual decoration.

Test all important workflows and fix errors before declaring the project complete.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://carepath-compass-insights.lovable.app/

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/c8c4d182-de1f-403f-9b67-ffc0b1dc9594).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
