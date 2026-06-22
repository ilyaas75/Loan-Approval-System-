# LoanFlow

LoanFlow is a MERN web application for banking institutions to manage loan approval and tracking.

## Stack

- Frontend: React, Vite, React Router, Axios, Lucide icons
- Backend: Node.js, Express, MongoDB, Mongoose, JWT, bcrypt
- Database: MongoDB

## Features

- Borrower registration and login
- Staff/admin login with role-based access
- Loan application submission and status tracking
- Configurable loan types with amount, term, and interest rules
- Separate loan documents with staff verification
- Separate loan reviews, approval decisions, and status history records
- Admin/officer approval, rejection, review, and disbursement workflow
- Repayment schedule generation after disbursement
- Repayment recording and overdue monitoring
- Notifications and audit logs
- Modern responsive dashboard design

## Main MongoDB Collections

- `users`
- `borrowerprofiles`
- `loantypes`
- `loanapplications`
- `loandocuments`
- `loanreviews`
- `loanapprovals`
- `loanstatushistories`
- `repayments`
- `notifications`
- `auditlogs`

## Setup

1. Install frontend and backend dependencies:

   ```bash
   npm install --prefix frontend
   npm install --prefix backend
   ```

2. Copy the backend environment template:

   ```bash
   copy backend\.env.example backend\.env
   ```

3. Start MongoDB locally, then run:

   ```bash
   npm run backend
   npm run frontend
   ```

## Demo Accounts

The backend seeds these users on startup:

- Admin: `admin@loanapp.com`
- Officer: `ahmed@loanapp.com`
- Borrower: `hodan@example.com`

Password for all demo accounts: `password123`
