# PrepEdge API Documentation

## Authentication Endpoints

### POST /api/auth/login
Login with email and password.

**Request Body:**
```json
{
  "email": "user@example.com",
  "password": "password123"
}
```

**Response:**
```json
{
  "success": true,
  "user": {
    "id": "...",
    "name": "John Doe",
    "email": "user@example.com",
    "accountType": "student"
  }
}
```

### POST /api/auth/register
Register a new user account.

**Request Body:**
```json
{
  "name": "John Doe",
  "email": "user@example.com",
  "password": "password123",
  "accountType": "student"
}
```

## Interview Endpoints

### GET /api/questions
Fetch interview questions based on role and difficulty.

**Query Parameters:**
- `role`: Job role (e.g., "Full Stack Developer")
- `difficulty`: "Easy", "Medium", or "Hard"
- `limit`: Number of questions to return

**Response:**
```json
{
  "success": true,
  "questions": [
    {
      "id": "...",
      "text": "Explain the concept of closures in JavaScript",
      "category": "JavaScript",
      "difficulty": "Medium"
    }
  ]
}
```

### POST /api/interviews/start
Start a new mock interview session.

**Request Body:**
```json
{
  "role": "Full Stack Developer",
  "difficulty": "Medium"
}
```

## Booking Endpoints

### GET /api/bookings/mine
Get user's bookings (filtered by account type).

**Response:**
```json
{
  "success": true,
  "bookings": [
    {
      "id": "...",
      "date": "2024-01-15",
      "startTime": "14:00",
      "interviewer": {
        "name": "Jane Smith",
        "expertise": "Frontend Development"
      },
      "status": "confirmed",
      "amount": 1500
    }
  ]
}
```

### POST /api/razorpay/order
Start checkout for one session. The server holds the slot for 10 minutes, saves a pending booking, and sets the price and currency. Calling it again for the same session continues the same order.

**Request Body:**
```json
{
  "serviceId": "...",
  "slotId": "...",
  "studentNotes": "Need help with React hooks"
}
```

Returns 409 when the slot is booked, held by another student, or in the past.

### POST /api/bookings/create
Confirm the payment after checkout. The Razorpay webhook does the same work if the browser closes, and repeating either one is safe.

**Request Body:**
```json
{
  "razorpayOrderId": "...",
  "razorpayPaymentId": "...",
  "razorpaySignature": "..."
}
```

Returns 409 with code `REFUND_DUE` when the payment arrived after the slot was taken.

## AI Endpoints

### POST /api/ai/analyze-resume
Analyze a resume for ATS compatibility and suggestions.

**Request Body:**
```json
{
  "resumeText": "Full text content of the resume...",
  "targetRole": "Full Stack Developer"
}
```

**Response:**
```json
{
  "success": true,
  "analysis": {
    "atsScore": 85,
    "skillsScore": 78,
    "formatScore": 92,
    "recommendations": [
      "Add more quantifiable achievements",
      "Include relevant keywords from job description"
    ]
  }
}
```

### POST /api/ai/coach
Get AI coaching advice.

**Request Body:**
```json
{
  "message": "How should I prepare for system design interviews?",
  "context": "Previous conversation history..."
}
```

## Notification Endpoints

### GET /api/notifications
Get user's notifications.

**Query Parameters:**
- `limit`: Maximum number of notifications (default: 20)
- `unreadOnly`: true/false (default: false)

**Response:**
```json
{
  "success": true,
  "notifications": [
    {
      "id": "...",
      "type": "booking_confirmed",
      "title": "Booking Confirmed",
      "message": "Your session with Jane Smith is confirmed for Jan 15, 2024",
      "isRead": false,
      "createdAt": "2024-01-10T10:00:00Z",
      "actionUrl": "/dashboard/bookings"
    }
  ]
}
```

### PUT /api/notifications
Mark notifications as read.

**Request Body:**
```json
{
  "notificationIds": ["id1", "id2"],
  "markAllRead": false
}
```

## Admin Endpoints

### GET /api/admin/users
Get all users (Admin only).

**Query Parameters:**
- `page`: Page number (default: 1)
- `limit`: Items per page (default: 20)
- `accountType`: Filter by account type

### POST /api/admin/make-admin
Grant admin privileges to a user (Admin only).

**Request Body:**
```json
{
  "userId": "...",
  "isAdmin": true
}
```

## Error Responses

All endpoints return errors in this format:

```json
{
  "success": false,
  "message": "Error description",
  "code": "ERROR_CODE"
}
```

Common HTTP status codes:
- `400`: Bad Request
- `401`: Unauthorized
- `403`: Forbidden
- `404`: Not Found
- `429`: Too Many Requests
- `500`: Internal Server Error