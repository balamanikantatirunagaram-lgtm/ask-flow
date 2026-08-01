# AskFlow AI

AskFlow AI is a simple full-stack AI application built with React, Node.js, Express, Supabase, and the Gemini API.

## Features

- User Authentication (Signup, Login, Logout) via Supabase Auth
- Protected application pages
- Dashboard with total AI conversation stats
- Full-page AI chatbot with message history
- Row Level Security (RLS) ensuring users can only access their own chats
- Secure Gemini API integration via Node.js backend

## Prerequisites

- Node.js (v18+)
- A Supabase Project (Database + Auth)
- A Google Gemini API Key

## Setup Instructions

### 1. Database Setup (Supabase)

1. Create a new project on [Supabase](https://supabase.com).
2. Go to the **SQL Editor** in your Supabase dashboard.
3. Copy the contents of `database/schema.sql` and run it to create the `conversations` and `messages` tables and enable Row Level Security (RLS).
4. Ensure Email/Password authentication is enabled in **Authentication > Providers**.

### 2. Backend Setup

1. Navigate to the `backend` folder:
   ```bash
   cd backend
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Copy the `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```
4. Fill in the `.env` variables:
   - `PORT=3001`
   - `SUPABASE_URL=your_supabase_project_url`
   - `SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key` (Found in Project Settings > API)
   - `GEMINI_API_KEY=your_gemini_api_key` (Get from Google AI Studio)
5. Start the backend development server:
   ```bash
   npm run dev
   ```

### 3. Frontend Setup

1. Navigate to the `frontend` folder:
   ```bash
   cd frontend
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Copy the `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```
4. Fill in the `.env` variables:
   - `VITE_SUPABASE_URL=your_supabase_project_url`
   - `VITE_SUPABASE_ANON_KEY=your_supabase_anon_key` (Found in Project Settings > API)
5. Start the frontend development server:
   ```bash
   npm run dev
   ```

## Usage

1. Open the frontend URL (usually `http://localhost:5173`) in your browser.
2. Sign up for a new account.
3. Log in.
4. Explore the Dashboard and start a new chat with the Gemini AI.

## Technologies Used

- **Frontend:** React (Vite), TypeScript, Tailwind CSS, React Router, Lucide React
- **Backend:** Node.js, Express, TypeScript, Zod, @google/genai
- **Database/Auth:** Supabase (PostgreSQL)
