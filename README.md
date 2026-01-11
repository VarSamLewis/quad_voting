# Quadratic Voting App

A no-database quadratic voting application built with Bun, React, and WebSockets. Allows groups to make decisions using quadratic voting where voters allocate limited points across options, with the cost increasing quadratically.

## Features

- No sign-up required - anonymous voting with browser-based duplicate prevention
- True quadratic voting: 1 vote = 1 point, 2 votes = 4 points, 3 votes = 9 points
- Each voter gets 10 points to allocate across ballot options
- Real-time results via WebSockets when ballot closes
- In-memory storage (no database required)
- Unique 6-character ballot codes
- Creator secret for closing ballots

## How It Works

### Create a Ballot
1. Click "Create Ballot"
2. Enter a title and at least 2 options
3. Receive a ballot code (share with voters) and creator secret (keep private)

### Vote
1. Click "Enter Code"
2. Enter the 6-character ballot code
3. Allocate your 10 points across options using +/- buttons
4. Points are consumed quadratically (doubling votes quadruples the cost)
5. Submit your vote

### Close Ballot and View Results
1. Navigate to results screen
2. Enter your creator secret to close voting
3. Results appear instantly and broadcast to all connected voters via WebSocket

## Technical Details

- **Frontend**: React with TypeScript
- **Backend**: Bun.serve with WebSocket support
- **Storage**: In-memory Map (data lost on server restart)
- **Duplicate Prevention**: Browser localStorage stores voter ID per ballot
- **Real-time Updates**: WebSocket connections notify voters when ballot closes

## Installation

```bash
bun install
```

## Development

Start the development server with hot reloading:

```bash
bun dev
```

The app runs at http://localhost:3000

## Production

Build for production:

```bash
bun build
```

Run production server:

```bash
bun start
```

## API Endpoints

- `POST /api/ballot` - Create a new ballot
- `GET /api/ballot/:code` - Get ballot details
- `POST /api/ballot/:code/vote` - Submit a vote
- `POST /api/ballot/:code/close` - Close ballot (requires creator secret)

## Project Structure

```
src/
├── index.ts        # Server with API routes and WebSocket handling
├── App.tsx         # React app with all screens
├── index.html      # HTML entry point
├── frontend.tsx    # React bootstrapping
└── index.css       # Styles
```

## Quadratic Voting Explained

In quadratic voting, the cost to cast votes increases quadratically:
- 1 vote costs 1 point
- 2 votes cost 4 points (2²)
- 3 votes cost 9 points (3²)

With 10 points, you can cast:
- 3 votes for one option (9 pts) + 1 vote for another (1 pt)
- 2 votes each for two options (4 pts + 4 pts) + 1 vote for one option (1 pt + 1 pt)
- 1 vote for up to 10 different options

This system balances preference intensity - voters can't dominate by spreading votes thinly.
