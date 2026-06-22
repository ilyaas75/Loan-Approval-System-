import bcrypt from 'bcryptjs';
import cors from 'cors';
import dotenv from 'dotenv';
import express from 'express';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import morgan from 'morgan';
import { z } from 'zod';

dotenv.config();

// Dejinta aasaasiga ah ee Express server-ka iyo environment variables-ka.
const app = express();
const PORT = process.env.PORT || 5000;
const JWT_SECRET = process.env.JWT_SECRET || 'dev_only_change_me';
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/loan_approval_system';

app.use(cors({ origin: process.env.CLIENT_URL || 'http://localhost:5173', credentials: true }));
app.use(express.json({ limit: '2mb' }));
app.use(morgan('dev'));

const roles = ['borrower', 'officer', 'admin'];
const loanStatuses = ['pending', 'under_review', 'approved', 'rejected', 'disbursed', 'closed', 'defaulted'];
const repaymentStatuses = ['pending', 'partial', 'paid', 'overdue', 'waived'];

// User model: wuxuu kaydiyaa borrower, officer, iyo admin accounts.
const userSchema = new mongoose.Schema(
  {
    fullName: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, trim: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: roles, default: 'borrower' },
    isActive: { type: Boolean, default: true },
    emailVerified: { type: Boolean, default: false },
  },
  { timestamps: true }
);

// Borrower profile: xog dheeraad ah oo ku saabsan dhaqaalaha iyo aqoonsiga borrower-ka.
const borrowerProfileSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    dateOfBirth: Date,
    nationalId: { type: String, unique: true, sparse: true },
    address: String,
    employmentStatus: {
      type: String,
      enum: ['employed', 'self_employed', 'unemployed', 'student', 'retired', ''],
      default: '',
    },
    employerName: String,
    monthlyIncome: { type: Number, default: 0 },
    creditScore: { type: Number, min: 300, max: 850 },
    bankAccountNo: String,
    bankName: String,
  },
  { timestamps: true }
);

// Loan type: noocyada loan-ka ee bankigu bixin karo iyo xeerarkooda.
const loanTypeSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    code: { type: String, required: true, unique: true, lowercase: true, trim: true },
    description: String,
    minAmount: { type: Number, default: 100 },
    maxAmount: { type: Number, default: 100000 },
    defaultInterestRate: { type: Number, default: 12 },
    minTermMonths: { type: Number, default: 1 },
    maxTermMonths: { type: Number, default: 60 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

// Loan application: codsiga loan-ka iyo status-kiisa hadda.
const loanApplicationSchema = new mongoose.Schema(
  {
    borrower: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    officer: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    loanType: { type: String, required: true, lowercase: true, trim: true },
    amountRequested: { type: Number, required: true, min: 100 },
    amountApproved: { type: Number, min: 0 },
    interestRate: { type: Number, min: 0, default: 12 },
    termMonths: { type: Number, required: true, min: 1 },
    purpose: { type: String, required: true },
    status: { type: String, enum: loanStatuses, default: 'pending' },
    reviewedAt: Date,
    disbursedAt: Date,
    dueDate: Date,
    rejectionReason: String,
    notes: String,
  },
  { timestamps: true }
);

// Loan document: documents-ka uu borrower-ku soo gudbiyo iyo verification-ka staff-ka.
const loanDocumentSchema = new mongoose.Schema(
  {
    loan: { type: mongoose.Schema.Types.ObjectId, ref: 'LoanApplication', required: true },
    borrower: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    documentType: { type: String, default: 'supporting_document' },
    name: { type: String, required: true },
    url: String,
    verificationStatus: { type: String, enum: ['pending', 'verified', 'rejected'], default: 'pending' },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    reviewedAt: Date,
    remarks: String,
  },
  { timestamps: true }
);

// Loan review: qiimeynta officer-ka ka hor approve ama reject.
const loanReviewSchema = new mongoose.Schema(
  {
    loan: { type: mongoose.Schema.Types.ObjectId, ref: 'LoanApplication', required: true },
    reviewer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    riskRating: { type: String, enum: ['low', 'medium', 'high'], default: 'medium' },
    recommendation: { type: String, enum: ['continue_review', 'approve', 'reject'], default: 'continue_review' },
    remarks: String,
  },
  { timestamps: true }
);

// Loan approval: record gooni ah oo kaydiya go'aanka approve/reject.
const loanApprovalSchema = new mongoose.Schema(
  {
    loan: { type: mongoose.Schema.Types.ObjectId, ref: 'LoanApplication', required: true },
    approver: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    decision: { type: String, enum: ['approved', 'rejected'], required: true },
    amountApproved: Number,
    interestRate: Number,
    termMonths: Number,
    reason: String,
  },
  { timestamps: true }
);

// Status history: taariikhda isbedel kasta oo ku dhaca loan status-ka.
const loanStatusHistorySchema = new mongoose.Schema(
  {
    loan: { type: mongoose.Schema.Types.ObjectId, ref: 'LoanApplication', required: true },
    status: { type: String, enum: loanStatuses, required: true },
    changedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    remarks: String,
  },
  { timestamps: true }
);

// Repayment schedule: installment kasta, lacagta due-ga ah, iyo lacagta la bixiyay.
const repaymentSchema = new mongoose.Schema(
  {
    loan: { type: mongoose.Schema.Types.ObjectId, ref: 'LoanApplication', required: true },
    borrower: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    amountDue: { type: Number, required: true },
    amountPaid: { type: Number, default: 0 },
    dueDate: { type: Date, required: true },
    paidDate: Date,
    paymentMethod: { type: String, enum: ['cash', 'bank_transfer', 'mobile_money', 'cheque', 'other', ''] },
    referenceNo: String,
    status: { type: String, enum: repaymentStatuses, default: 'pending' },
    penaltyAmount: { type: Number, default: 0 },
    notes: String,
  },
  { timestamps: true }
);

// Notification model: fariimaha system-ku u diro users-ka.
const notificationSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true },
    message: { type: String, required: true },
    type: {
      type: String,
      enum: ['loan_approved', 'loan_rejected', 'payment_due', 'payment_received', 'payment_overdue', 'system', 'general'],
      default: 'general',
    },
    isRead: { type: Boolean, default: false },
    readAt: Date,
    referenceId: mongoose.Schema.Types.ObjectId,
  },
  { timestamps: true }
);

// Audit log: wuxuu kaydiyaa user-ka sameeyay action kasta oo muhiim ah.
const auditLogSchema = new mongoose.Schema(
  {
    actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    action: { type: String, required: true },
    target: String,
    targetId: mongoose.Schema.Types.ObjectId,
    oldValues: Object,
    newValues: Object,
    ipAddress: String,
    userAgent: String,
  },
  { timestamps: true }
);

const User = mongoose.model('User', userSchema);
const BorrowerProfile = mongoose.model('BorrowerProfile', borrowerProfileSchema);
const LoanType = mongoose.model('LoanType', loanTypeSchema);
const LoanApplication = mongoose.model('LoanApplication', loanApplicationSchema);
const LoanDocument = mongoose.model('LoanDocument', loanDocumentSchema);
const LoanReview = mongoose.model('LoanReview', loanReviewSchema);
const LoanApproval = mongoose.model('LoanApproval', loanApprovalSchema);
const LoanStatusHistory = mongoose.model('LoanStatusHistory', loanStatusHistorySchema);
const Repayment = mongoose.model('Repayment', repaymentSchema);
const Notification = mongoose.model('Notification', notificationSchema);
const AuditLog = mongoose.model('AuditLog', auditLogSchema);

const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// JWT token ayaa lagu xaqiijiyaa user-ka markuu login sameeyo.
const sendToken = (user) => {
  const payload = { id: user._id, role: user.role };
  return jwt.sign(payload, JWT_SECRET, { expiresIn: '7d' });
};

const sanitizeUser = (user) => ({
  id: user._id,
  fullName: user.fullName,
  email: user.email,
  phone: user.phone,
  role: user.role,
  isActive: user.isActive,
});

// Middleware-kan wuxuu hubiyaa in request-ku leeyahay token sax ah.
const requireAuth = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;

  if (!token) {
    return res.status(401).json({ message: 'Authentication required' });
  }

  const decoded = jwt.verify(token, JWT_SECRET);
  const user = await User.findById(decoded.id);

  if (!user || !user.isActive) {
    return res.status(401).json({ message: 'Invalid or inactive account' });
  }

  req.user = user;
  next();
});

// Middleware-kan wuxuu xaddidaa routes-ka iyadoo lagu saleynayo role-ka user-ka.
const requireRole = (...allowedRoles) => (req, res, next) => {
  if (!allowedRoles.includes(req.user.role)) {
    return res.status(403).json({ message: 'You are not allowed to perform this action' });
  }
  next();
};

// Validation helper: wuxuu hubiyaa in body-ga request-ku la mid yahay schema-ga Zod.
const validate = (schema) => (req, res, next) => {
  const result = schema.safeParse(req.body);
  if (!result.success) {
    return res.status(400).json({ message: 'Validation failed', errors: result.error.flatten().fieldErrors });
  }
  req.body = result.data;
  next();
};

// Audit helper: action kasta oo muhiim ah wuxuu galayaa audit logs.
const logAudit = async (req, action, target, targetId, oldValues, newValues) => {
  await AuditLog.create({
    actor: req.user?._id,
    action,
    target,
    targetId,
    oldValues,
    newValues,
    ipAddress: req.ip,
    userAgent: req.get('user-agent'),
  });
};

const createNotification = (user, title, message, type, referenceId) =>
  Notification.create({ user, title, message, type, referenceId });

// Status history helper: wuxuu kaydiyaa halka loan-ku marayo workflow-ga.
const createStatusHistory = (loan, status, changedBy, remarks = '') =>
  LoanStatusHistory.create({ loan: loan._id, status, changedBy, remarks });

// Helper-kan wuxuu loan-ka ku daraa documents, reviews, approvals, iyo history.
const enrichLoan = async (loan) => {
  const plainLoan = typeof loan.toObject === 'function' ? loan.toObject() : loan;
  const [loanTypeDetails, documents, reviews, approvals, statusHistory] = await Promise.all([
    LoanType.findOne({ code: plainLoan.loanType }).lean(),
    LoanDocument.find({ loan: plainLoan._id }).populate('reviewedBy', 'fullName email role').sort({ createdAt: -1 }).lean(),
    LoanReview.find({ loan: plainLoan._id }).populate('reviewer', 'fullName email role').sort({ createdAt: -1 }).lean(),
    LoanApproval.find({ loan: plainLoan._id }).populate('approver', 'fullName email role').sort({ createdAt: -1 }).lean(),
    LoanStatusHistory.find({ loan: plainLoan._id }).populate('changedBy', 'fullName email role').sort({ createdAt: 1 }).lean(),
  ]);

  return {
    ...plainLoan,
    loanTypeDetails,
    documents,
    reviews,
    approvals,
    statusHistory,
  };
};

const enrichLoans = (loans) => Promise.all(loans.map((loan) => enrichLoan(loan)));

// Date helper: repayment schedule-ka ayuu bil walba ku kordhiyaa.
const addMonths = (date, months) => {
  const value = new Date(date);
  value.setMonth(value.getMonth() + months);
  return value;
};

// Marka loan la disburse gareeyo, function-kan wuxuu abuuraa repayment schedule.
const generateRepaymentSchedule = async (loan) => {
  const total = Number(loan.amountApproved || loan.amountRequested) * (1 + Number(loan.interestRate || 0) / 100);
  const monthlyAmount = Math.round((total / loan.termMonths) * 100) / 100;
  const repayments = [];

  for (let month = 1; month <= loan.termMonths; month += 1) {
    repayments.push({
      loan: loan._id,
      borrower: loan.borrower,
      amountDue: month === loan.termMonths ? Math.round((total - monthlyAmount * (month - 1)) * 100) / 100 : monthlyAmount,
      dueDate: addMonths(new Date(), month),
      status: 'pending',
    });
  }

  await Repayment.deleteMany({ loan: loan._id });
  return Repayment.insertMany(repayments);
};

const registerSchema = z.object({
  fullName: z.string().min(2),
  email: z.string().email(),
  phone: z.string().min(7).optional().or(z.literal('')),
  password: z.string().min(6),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const profileSchema = z.object({
  dateOfBirth: z.string().optional().or(z.literal('')),
  nationalId: z.string().optional().or(z.literal('')),
  address: z.string().optional().or(z.literal('')),
  employmentStatus: z.enum(['employed', 'self_employed', 'unemployed', 'student', 'retired', '']).optional(),
  employerName: z.string().optional().or(z.literal('')),
  monthlyIncome: z.coerce.number().min(0).optional(),
  creditScore: z.coerce.number().min(300).max(850).optional(),
  bankAccountNo: z.string().optional().or(z.literal('')),
  bankName: z.string().optional().or(z.literal('')),
});

const loanSchema = z.object({
  loanType: z.string().trim().min(2),
  amountRequested: z.coerce.number().min(100),
  termMonths: z.coerce.number().min(1).max(360),
  purpose: z.string().trim().min(3),
  monthlyIncome: z.coerce.number().min(0).optional(),
  documents: z
    .array(z.object({ name: z.string().trim().min(2), type: z.string().optional(), url: z.string().optional() }))
    .optional(),
});

const statusSchema = z.object({
  status: z.enum(['under_review', 'approved', 'rejected']),
  amountApproved: z.coerce.number().min(0).optional(),
  interestRate: z.coerce.number().min(0).max(100).optional(),
  notes: z.string().optional().or(z.literal('')),
  rejectionReason: z.string().optional().or(z.literal('')),
  riskRating: z.enum(['low', 'medium', 'high']).default('medium'),
});

const paymentSchema = z.object({
  amountPaid: z.coerce.number().min(1),
  paymentMethod: z.enum(['cash', 'bank_transfer', 'mobile_money', 'cheque', 'other']).default('bank_transfer'),
  referenceNo: z.string().optional().or(z.literal('')),
  notes: z.string().optional().or(z.literal('')),
});

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', service: 'loan-approval-api' });
});

// Public route: frontend-ku wuxuu ka akhriyaa noocyada loan-ka ee active-ka ah.
app.get(
  '/api/loan-types',
  asyncHandler(async (req, res) => {
    const loanTypes = await LoanType.find({ isActive: true }).sort({ name: 1 });
    res.json({ loanTypes });
  })
);

// Admin route: admin-ku wuxuu ku dari karaa ama ku cusbooneysiin karaa loan type.
app.post(
  '/api/admin/loan-types',
  requireAuth,
  requireRole('admin'),
  asyncHandler(async (req, res) => {
    const schema = z.object({
      name: z.string().min(2),
      code: z.string().min(2),
      description: z.string().optional().or(z.literal('')),
      minAmount: z.coerce.number().min(0).default(100),
      maxAmount: z.coerce.number().min(100).default(100000),
      defaultInterestRate: z.coerce.number().min(0).max(100).default(12),
      minTermMonths: z.coerce.number().min(1).default(1),
      maxTermMonths: z.coerce.number().min(1).default(60),
    });
    const body = schema.parse(req.body);
    const loanType = await LoanType.findOneAndUpdate(
      { code: body.code.toLowerCase() },
      { ...body, code: body.code.toLowerCase() },
      { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
    );
    await logAudit(req, 'UPSERT_LOAN_TYPE', 'LoanType', loanType._id, null, loanType.toObject());
    res.status(201).json({ loanType });
  })
);

// Borrower registration: account cusub ayuu sameeyaa kadibna token ayuu celiyaa.
app.post(
  '/api/auth/register',
  validate(registerSchema),
  asyncHandler(async (req, res) => {
    const existing = await User.findOne({ email: req.body.email.toLowerCase() });
    if (existing) {
      return res.status(409).json({ message: 'Email is already registered' });
    }

    const passwordHash = await bcrypt.hash(req.body.password, 12);
    const user = await User.create({ ...req.body, passwordHash, role: 'borrower' });
    await BorrowerProfile.create({ user: user._id });
    await createNotification(user._id, 'Welcome to LoanFlow', 'Your borrower account is ready.', 'system');

    res.status(201).json({ token: sendToken(user), user: sanitizeUser(user) });
  })
);

// Login: email/password ayaa la xaqiijiyaa kadibna JWT token ayaa la bixiyaa.
app.post(
  '/api/auth/login',
  validate(loginSchema),
  asyncHandler(async (req, res) => {
    const user = await User.findOne({ email: req.body.email.toLowerCase() });
    const passwordMatches = user ? await bcrypt.compare(req.body.password, user.passwordHash) : false;

    if (!user || !passwordMatches) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    res.json({ token: sendToken(user), user: sanitizeUser(user) });
  })
);

app.get('/api/auth/me', requireAuth, (req, res) => {
  res.json({ user: sanitizeUser(req.user) });
});

// Borrower profile routes: borrower-ku wuxuu arkaa ama cusbooneysiiyaa xogtiisa.
app.get(
  '/api/profile/me',
  requireAuth,
  requireRole('borrower'),
  asyncHandler(async (req, res) => {
    const profile = await BorrowerProfile.findOne({ user: req.user._id });
    res.json({ profile });
  })
);

app.put(
  '/api/profile/me',
  requireAuth,
  requireRole('borrower'),
  validate(profileSchema),
  asyncHandler(async (req, res) => {
    const profile = await BorrowerProfile.findOneAndUpdate(
      { user: req.user._id },
      { ...req.body, dateOfBirth: req.body.dateOfBirth || undefined },
      { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
    );

    await logAudit(req, 'UPDATE_PROFILE', 'BorrowerProfile', profile._id, null, req.body);
    res.json({ profile });
  })
);

// Loan submission: borrower-ku wuxuu gudbiyaa codsi loan, documents-na waa la kaydiyaa.
app.post(
  '/api/loans',
  requireAuth,
  requireRole('borrower'),
  validate(loanSchema),
  asyncHandler(async (req, res) => {
    const loanType = await LoanType.findOne({ code: req.body.loanType.toLowerCase(), isActive: true });
    if (!loanType) {
      return res.status(400).json({ message: 'Selected loan type is not available' });
    }
    if (req.body.amountRequested < loanType.minAmount || req.body.amountRequested > loanType.maxAmount) {
      return res.status(400).json({ message: `Amount must be between ${loanType.minAmount} and ${loanType.maxAmount}` });
    }
    if (req.body.termMonths < loanType.minTermMonths || req.body.termMonths > loanType.maxTermMonths) {
      return res.status(400).json({ message: `Term must be between ${loanType.minTermMonths} and ${loanType.maxTermMonths} months` });
    }

    if (req.body.monthlyIncome !== undefined) {
      await BorrowerProfile.findOneAndUpdate(
        { user: req.user._id },
        { monthlyIncome: req.body.monthlyIncome },
        { upsert: true, returnDocument: 'after' }
      );
    }

    const loan = await LoanApplication.create({
      borrower: req.user._id,
      loanType: loanType.code,
      amountRequested: req.body.amountRequested,
      interestRate: loanType.defaultInterestRate,
      termMonths: req.body.termMonths,
      purpose: req.body.purpose,
    });

    if (req.body.documents?.length) {
      await LoanDocument.insertMany(
        req.body.documents.map((document) => ({
          loan: loan._id,
          borrower: req.user._id,
          documentType: document.type || 'supporting_document',
          name: document.name,
          url: document.url || '',
        }))
      );
    }

    await createStatusHistory(loan, 'pending', req.user._id, 'Loan application submitted');
    await createNotification(req.user._id, 'Loan application submitted', 'Your application is pending review.', 'general', loan._id);
    await logAudit(req, 'SUBMIT_LOAN', 'LoanApplication', loan._id, null, loan.toObject());
    res.status(201).json({ loan: await enrichLoan(loan) });
  })
);

// Borrower route: wuxuu soo celinayaa loan-yada user-ka login-gareysan.
app.get(
  '/api/loans/my',
  requireAuth,
  requireRole('borrower'),
  asyncHandler(async (req, res) => {
    const loans = await LoanApplication.find({ borrower: req.user._id }).sort({ createdAt: -1 });
    res.json({ loans: await enrichLoans(loans) });
  })
);

// Loan detail route: borrower wuxuu arki karaa kiisa, staff-kuna dhammaan.
app.get(
  '/api/loans/:id',
  requireAuth,
  asyncHandler(async (req, res) => {
    const loan = await LoanApplication.findById(req.params.id).populate('borrower', 'fullName email phone').populate('officer', 'fullName email');
    if (!loan) {
      return res.status(404).json({ message: 'Loan application not found' });
    }
    if (req.user.role === 'borrower' && !loan.borrower._id.equals(req.user._id)) {
      return res.status(403).json({ message: 'You can only view your own applications' });
    }
    res.json({ loan: await enrichLoan(loan) });
  })
);

// Staff route: officer/admin wuxuu arkaa dhammaan applications-ka.
app.get(
  '/api/admin/loans',
  requireAuth,
  requireRole('officer', 'admin'),
  asyncHandler(async (req, res) => {
    const loans = await LoanApplication.find()
      .populate('borrower', 'fullName email phone')
      .populate('officer', 'fullName email')
      .sort({ createdAt: -1 });
    res.json({ loans: await enrichLoans(loans) });
  })
);

// Staff route: review, approve, ama reject ayuu ku sameeyaa codsiga loan-ka.
app.patch(
  '/api/admin/loans/:id/status',
  requireAuth,
  requireRole('officer', 'admin'),
  validate(statusSchema),
  asyncHandler(async (req, res) => {
    const loan = await LoanApplication.findById(req.params.id);
    if (!loan) {
      return res.status(404).json({ message: 'Loan application not found' });
    }

    if (req.body.status === 'rejected' && !req.body.rejectionReason) {
      return res.status(400).json({ message: 'A rejection reason is required' });
    }

    const oldValues = loan.toObject();
    loan.status = req.body.status;
    loan.officer = req.user._id;
    loan.reviewedAt = new Date();
    loan.notes = req.body.notes || loan.notes;
    loan.rejectionReason = req.body.status === 'rejected' ? req.body.rejectionReason : undefined;

    await LoanReview.create({
      loan: loan._id,
      reviewer: req.user._id,
      riskRating: req.body.riskRating,
      recommendation:
        req.body.status === 'approved' ? 'approve' : req.body.status === 'rejected' ? 'reject' : 'continue_review',
      remarks: req.body.notes || req.body.rejectionReason || '',
    });

    if (req.body.status === 'approved') {
      loan.amountApproved = req.body.amountApproved || loan.amountRequested;
      loan.interestRate = req.body.interestRate ?? loan.interestRate;
      loan.dueDate = addMonths(new Date(), loan.termMonths);
      await LoanApproval.create({
        loan: loan._id,
        approver: req.user._id,
        decision: 'approved',
        amountApproved: loan.amountApproved,
        interestRate: loan.interestRate,
        termMonths: loan.termMonths,
        reason: req.body.notes || 'Approved after review',
      });
      await createNotification(loan.borrower, 'Loan approved', 'Your loan has been approved. Await disbursement.', 'loan_approved', loan._id);
    }

    if (req.body.status === 'under_review') {
      await createNotification(loan.borrower, 'Loan under review', 'A loan officer is reviewing your application.', 'general', loan._id);
    }

    if (req.body.status === 'rejected') {
      await LoanApproval.create({
        loan: loan._id,
        approver: req.user._id,
        decision: 'rejected',
        reason: req.body.rejectionReason,
      });
      await createNotification(loan.borrower, 'Loan rejected', req.body.rejectionReason, 'loan_rejected', loan._id);
    }

    await loan.save();
    await createStatusHistory(loan, loan.status, req.user._id, req.body.notes || req.body.rejectionReason || '');
    await logAudit(req, 'UPDATE_LOAN_STATUS', 'LoanApplication', loan._id, oldValues, loan.toObject());
    res.json({ loan: await enrichLoan(loan) });
  })
);

// Staff route: approved loan ayaa loo beddelaa disbursed, repayment schedule-na waa la abuuraa.
app.patch(
  '/api/admin/loans/:id/disburse',
  requireAuth,
  requireRole('officer', 'admin'),
  asyncHandler(async (req, res) => {
    const loan = await LoanApplication.findById(req.params.id);
    if (!loan) {
      return res.status(404).json({ message: 'Loan application not found' });
    }
    if (loan.status !== 'approved') {
      return res.status(400).json({ message: 'Only approved loans can be disbursed' });
    }

    const oldValues = loan.toObject();
    loan.status = 'disbursed';
    loan.disbursedAt = new Date();
    await loan.save();
    await generateRepaymentSchedule(loan);
    await createStatusHistory(loan, 'disbursed', req.user._id, 'Approved funds disbursed and repayment schedule generated');
    await createNotification(loan.borrower, 'Loan disbursed', 'Your repayment schedule is now available.', 'loan_approved', loan._id);
    await logAudit(req, 'DISBURSE_LOAN', 'LoanApplication', loan._id, oldValues, loan.toObject());

    res.json({ loan: await enrichLoan(loan) });
  })
);

// Staff route: document-ka borrower-ka ayaa verified ama rejected laga dhigi karaa.
app.patch(
  '/api/admin/loan-documents/:id/verify',
  requireAuth,
  requireRole('officer', 'admin'),
  asyncHandler(async (req, res) => {
    const schema = z.object({
      verificationStatus: z.enum(['verified', 'rejected']),
      remarks: z.string().optional().or(z.literal('')),
    });
    const body = schema.parse(req.body);
    const document = await LoanDocument.findByIdAndUpdate(
      req.params.id,
      { ...body, reviewedBy: req.user._id, reviewedAt: new Date() },
      { returnDocument: 'after' }
    );

    if (!document) {
      return res.status(404).json({ message: 'Loan document not found' });
    }

    await logAudit(req, 'VERIFY_LOAN_DOCUMENT', 'LoanDocument', document._id, null, document.toObject());
    res.json({ document });
  })
);

// Borrower route: repayment schedule-kiisa ayuu arkaa.
app.get(
  '/api/repayments/my',
  requireAuth,
  requireRole('borrower'),
  asyncHandler(async (req, res) => {
    const repayments = await Repayment.find({ borrower: req.user._id }).populate('loan', 'loanType status amountApproved').sort({ dueDate: 1 });
    res.json({ repayments });
  })
);

// Staff route: dhammaan repayments-ka iyo overdue accounts-ka ayuu arkaa.
app.get(
  '/api/admin/repayments',
  requireAuth,
  requireRole('officer', 'admin'),
  asyncHandler(async (req, res) => {
    const today = new Date();
    await Repayment.updateMany({ dueDate: { $lt: today }, status: { $in: ['pending', 'partial'] } }, { status: 'overdue' });
    const repayments = await Repayment.find()
      .populate('borrower', 'fullName email phone')
      .populate('loan', 'loanType status amountApproved')
      .sort({ dueDate: 1 });
    res.json({ repayments });
  })
);

// Staff route: payment ayaa la record-gareeyaa, overpayment-kana waa la diidaa.
app.post(
  '/api/admin/repayments/:id/payment',
  requireAuth,
  requireRole('officer', 'admin'),
  validate(paymentSchema),
  asyncHandler(async (req, res) => {
    const repayment = await Repayment.findById(req.params.id);
    if (!repayment) {
      return res.status(404).json({ message: 'Repayment not found' });
    }

    const oldValues = repayment.toObject();
    const totalDue = repayment.amountDue + repayment.penaltyAmount;
    const remainingBalance = Math.max(totalDue - repayment.amountPaid, 0);

    if (repayment.status === 'paid' || remainingBalance <= 0) {
      return res.status(400).json({ message: 'This repayment is already fully paid' });
    }

    if (req.body.amountPaid > remainingBalance) {
      return res.status(400).json({
        message: `Payment rejected. Remaining balance is ${remainingBalance}, but received ${req.body.amountPaid}.`,
      });
    }

    repayment.amountPaid += req.body.amountPaid;
    repayment.paymentMethod = req.body.paymentMethod;
    repayment.referenceNo = req.body.referenceNo;
    repayment.notes = req.body.notes;
    repayment.paidDate = new Date();
    repayment.status = repayment.amountPaid >= totalDue ? 'paid' : 'partial';
    await repayment.save();

    await createNotification(repayment.borrower, 'Payment recorded', `A payment of ${req.body.amountPaid} was recorded.`, 'payment_received', repayment._id);
    await logAudit(req, 'RECORD_REPAYMENT', 'Repayment', repayment._id, oldValues, repayment.toObject());
    res.json({ repayment });
  })
);

// User notifications: fariimaha user-ka login-gareysan.
app.get(
  '/api/notifications',
  requireAuth,
  asyncHandler(async (req, res) => {
    const notifications = await Notification.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(50);
    res.json({ notifications });
  })
);

// Notification read route: notification ayaa read laga dhigayaa.
app.patch(
  '/api/notifications/:id/read',
  requireAuth,
  asyncHandler(async (req, res) => {
    const notification = await Notification.findOneAndUpdate(
      { _id: req.params.id, user: req.user._id },
      { isRead: true, readAt: new Date() },
      { returnDocument: 'after' }
    );
    res.json({ notification });
  })
);

// Admin route: audit trail-ka system-ka.
app.get(
  '/api/admin/audit-logs',
  requireAuth,
  requireRole('admin'),
  asyncHandler(async (req, res) => {
    const logs = await AuditLog.find().populate('actor', 'fullName email role').sort({ createdAt: -1 }).limit(100);
    res.json({ logs });
  })
);

// Admin route: users-ka system-ka oo aan password hash la soo celin.
app.get(
  '/api/admin/users',
  requireAuth,
  requireRole('admin'),
  asyncHandler(async (req, res) => {
    const users = await User.find().select('-passwordHash').sort({ createdAt: -1 });
    res.json({ users });
  })
);

app.use((req, res) => {
  res.status(404).json({ message: 'Route not found' });
});

// Central error handler: errors-ka guud iyo validation errors-ka ayuu hagaajiyaa.
app.use((error, req, res, next) => {
  if (error instanceof z.ZodError) {
    return res.status(400).json({ message: 'Validation failed', errors: error.flatten().fieldErrors });
  }

  if (error.name === 'JsonWebTokenError') {
    return res.status(401).json({ message: 'Invalid token' });
  }

  if (error.code === 11000) {
    return res.status(409).json({ message: 'Duplicate value already exists' });
  }

  console.error(error);
  res.status(500).json({ message: 'Server error', detail: process.env.NODE_ENV === 'production' ? undefined : error.message });
});

// Seed data: loan types iyo demo users ayaa la abuuraa marka server-ku bilaabmo.
const seedUsers = async () => {
  const loanTypes = [
    {
      name: 'Personal Loan',
      code: 'personal',
      description: 'Flexible lending for personal needs and emergencies.',
      minAmount: 100,
      maxAmount: 20000,
      defaultInterestRate: 12,
      minTermMonths: 3,
      maxTermMonths: 48,
    },
    {
      name: 'Business Loan',
      code: 'business',
      description: 'Working capital and growth financing for businesses.',
      minAmount: 500,
      maxAmount: 100000,
      defaultInterestRate: 14,
      minTermMonths: 6,
      maxTermMonths: 60,
    },
    {
      name: 'Education Loan',
      code: 'education',
      description: 'Tuition and education expense financing.',
      minAmount: 100,
      maxAmount: 30000,
      defaultInterestRate: 9,
      minTermMonths: 6,
      maxTermMonths: 72,
    },
    {
      name: 'Home Loan',
      code: 'home',
      description: 'Longer-term property and housing finance.',
      minAmount: 5000,
      maxAmount: 250000,
      defaultInterestRate: 8,
      minTermMonths: 12,
      maxTermMonths: 240,
    },
    {
      name: 'Vehicle Loan',
      code: 'vehicle',
      description: 'Car and transport asset financing.',
      minAmount: 1000,
      maxAmount: 80000,
      defaultInterestRate: 11,
      minTermMonths: 6,
      maxTermMonths: 84,
    },
  ];

  for (const loanType of loanTypes) {
    await LoanType.findOneAndUpdate(
      { code: loanType.code },
      { $setOnInsert: loanType },
      { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
    );
  }

  const users = [
    { fullName: 'Admin User', email: 'admin@loanapp.com', phone: '+252600000001', role: 'admin' },
    { fullName: 'Ahmed Officer', email: 'ahmed@loanapp.com', phone: '+252600000002', role: 'officer' },
    { fullName: 'Hodan Borrower', email: 'hodan@example.com', phone: '+252600000003', role: 'borrower' },
  ];

  const passwordHash = await bcrypt.hash('password123', 12);
  for (const user of users) {
    const created = await User.findOneAndUpdate(
      { email: user.email },
      { $setOnInsert: { ...user, passwordHash, emailVerified: true } },
      { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
    );

    if (user.role === 'borrower') {
      await BorrowerProfile.findOneAndUpdate(
        { user: created._id },
        { $setOnInsert: { user: created._id, employmentStatus: 'employed', monthlyIncome: 1200, creditScore: 690 } },
        { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
      );
    }
  }
};

mongoose
  .connect(MONGODB_URI)
  .then(async () => {
    await seedUsers();
    app.listen(PORT, () => {
      console.log(`Loan approval API running on http://localhost:${PORT}`);
    });
  })
  .catch((error) => {
    console.error('MongoDB connection failed:', error.message);
    process.exit(1);
  });
