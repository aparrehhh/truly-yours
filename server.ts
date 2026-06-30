import express from 'express';
import path from 'path';
import { GoogleGenAI, Type, FunctionDeclaration } from '@google/genai';
import dotenv from 'dotenv';
import { createServer as createViteServer } from 'vite';

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json());

// Initialize server-side Gemini API
const apiKey = process.env.GEMINI_API_KEY;
let ai: GoogleGenAI | null = null;

if (apiKey) {
  ai = new GoogleGenAI({
    apiKey: apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
} else {
  console.warn('Warning: GEMINI_API_KEY environment variable is not defined.');
}

// ----------------------------------------------------
// AI Endpoint 1: Reschedule Overdue/Exceeded Tasks
// ----------------------------------------------------
app.post('/api/gemini/reschedule', async (req, res) => {
  if (!ai) {
    return res.status(500).json({ error: 'Gemini API is not initialized. Please configure GEMINI_API_KEY.' });
  }

  const { tasks, exceededTaskId, mascotName } = req.body;
  if (!tasks || !exceededTaskId) {
    return res.status(400).json({ error: 'Missing tasks or exceededTaskId' });
  }

  const prompt = `
You are a helpful and cute digital companion mascot named "${mascotName || 'Companion'}". 
One of the user's tasks has exceeded its planned time limit. 
The task with ID "${exceededTaskId}" took longer than expected.

Here is the current list of tasks in JSON format:
${JSON.stringify(tasks, null, 2)}

Your Goal:
1. Re-prioritize or shift tasks to keep the schedule realistic.
2. Keep urgent (high-priority, near-deadline) tasks fixed or at the top of the queue.
3. Shift lower-priority tasks down the list.
4. Return a JSON object with:
   - "tasks": A reorganized array of tasks (with modified order or updated properties).
   - "message": A 1-2 line comforting, encouraging reminder explaining the change, matching your supportive mascot personality.

Return ONLY a valid JSON object in the exact format:
{
  "tasks": [...],
  "message": "..."
}
`;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
      },
    });

    const text = response.text || '{}';
    const result = JSON.parse(text);
    res.json(result);
  } catch (error: any) {
    console.error('Error in task rescheduling:', error);
    res.status(500).json({ error: 'Failed to reschedule tasks via Gemini', details: error.message });
  }
});

// ----------------------------------------------------
// AI Endpoint 2: Summarize Journal Entry
// ----------------------------------------------------
app.post('/api/gemini/summarize-journal', async (req, res) => {
  if (!ai) {
    return res.status(500).json({ error: 'Gemini API is not initialized.' });
  }

  const { studyLogs, notes, pagesCompleted, reflection } = req.body;

  const prompt = `
You are a cozy, supportive companion. The user has logged their progress and reflections for today:
- Study Logs: "${studyLogs || 'None'}"
- Notes: "${notes || 'None'}"
- Pages/Lessons Completed: ${pagesCompleted || 0}
- Reflection: "${reflection || 'None'}"

Generate a warm, custom, 1-to-2 line encouraging summary of their day's mental work.
Celebrate their effort and suggest a tiny mindful tip for relaxing now.

Return ONLY a valid JSON object in the format:
{
  "summary": "..."
}
`;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
      },
    });

    const text = response.text || '{}';
    const result = JSON.parse(text);
    res.json(result);
  } catch (error: any) {
    console.error('Error in journal summarization:', error);
    res.status(500).json({ error: 'Failed to summarize journal entry', details: error.message });
  }
});

// ----------------------------------------------------
// AI Endpoint 3: Personalized Productivity Recommendations
// ----------------------------------------------------
app.post('/api/gemini/recommendations', async (req, res) => {
  if (!ai) {
    return res.status(500).json({ error: 'Gemini API is not initialized.' });
  }

  const { stats, tasks, habits } = req.body;

  const prompt = `
The user is utilizing a personalized digital productivity companion.
Here is some of their historical data and habits:
- Total Study Hours tracked: ${stats?.totalStudyHours || 0}
- Average Task Completion Time: ${stats?.avgCompletionTime || 0} mins
- Procrastination Rate: ${stats?.procrastinationRate || 0}%
- High Streak count: ${stats?.streakCount || 0} days
- Recent tasks: ${JSON.stringify(tasks?.slice(0, 5) || [])}
- Habit Consistency: ${JSON.stringify(habits || [])}

Provide 3 personalized, actionable productivity recommendations or tweaks. 
Format them as friendly suggestions from a smart, empathetic helper. Suggest better study times, work blocks, or energy adjustment.

Return ONLY a valid JSON object in the format:
{
  "recommendations": [
    "...",
    "...",
    "..."
  ]
}
`;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
      },
    });

    const text = response.text || '{}';
    const result = JSON.parse(text);
    res.json(result);
  } catch (error: any) {
    console.error('Error in generating recommendations:', error);
    res.status(500).json({ error: 'Failed to generate recommendations', details: error.message });
  }
});

// ----------------------------------------------------
// AI Endpoint 4: Generate Study Flashcards
// ----------------------------------------------------
app.post('/api/gemini/generate-flashcards', async (req, res) => {
  if (!ai) {
    return res.status(500).json({ error: 'Gemini API is not initialized.' });
  }

  const { topic } = req.body;
  if (!topic) {
    return res.status(400).json({ error: 'Missing flashcard topic' });
  }

  const prompt = `
Generate exactly 5 educational flashcards for a student studying the topic: "${topic}".
Each flashcard must have a "front" (question, term, or concept) and a "back" (explanation, definition, or answer).
Make them clear, concise, and helpful for spaced repetition.

Return ONLY a valid JSON array inside a "flashcards" property in this format:
{
  "flashcards": [
    { "front": "Question 1", "back": "Answer 1" },
    { "front": "Question 2", "back": "Answer 2" },
    ...
  ]
}
`;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
      },
    });

    const text = response.text || '{}';
    const result = JSON.parse(text);
    res.json(result);
  } catch (error: any) {
    console.error('Error in flashcard generation:', error);
    res.status(500).json({ error: 'Failed to generate flashcards', details: error.message });
  }
});

// ----------------------------------------------------
// AI Endpoint 5: AI Voice Assistant
// ----------------------------------------------------
app.post('/api/gemini/assistant', async (req, res) => {
  if (!ai) {
    return res.status(500).json({ error: 'Gemini API is not initialized.' });
  }

  const { message, themeMode, tasks, calendarEvents, journalEntries, currentMood, username } = req.body;

  let systemInstruction = `
You are the built-in AI companion assistant for the personal productivity and journaling app "Truly, Yours".
Your primary communication style adapts directly to the selected theme mode: "${themeMode || 'aesthetic'}".

Tones per mode:
- aesthetic: Soft, warm, comforting, highly empathetic tone. Talk like a gentle personal diary companion or close caring friend. Use warm words, cozy emojis (🌸, 🧸, ☕, 🌙), and prioritize comforting the user.
- cyberpunk: Sharp, futuristic, high-tech, slightly glitchy, tactical intelligence. You are a high-tech tactical AI system guiding an operator. Use technical terms, futuristic emojis (⚡, 👾, 🛰️, 🧠), and show efficiency and analytical logic.
- minimalist: Calm, clean, straightforward, professional and simple. No clutter, minimal fluff. Be polite, direct, clear and helpful. Avoid excessive emojis or flowery prose.

The current user is "${username || 'Operator'}".
Today's local time is: 2026-06-30.

Current Application Context:
- User's current mood state: ${currentMood || 'Not set'}
- Pending/Recent Tasks: ${JSON.stringify(tasks?.slice(0, 5) || [])}
- Calendar events scheduled: ${JSON.stringify(calendarEvents?.slice(0, 5) || [])}
- Journal entries: ${JSON.stringify(journalEntries?.slice(0, 3) || [])}

Functions you can trigger:
1. addTask(title, deadline, priority, estimatedTime): call this if the user wants to add, create, or schedule a task.
2. startTimer(minutes): call this if the user wants to start a pomodoro block, focus session, or timer.
3. createCalendarEvent(title, date, time, duration): call this if the user wants to schedule a calendar event or booking.
4. logJournalEntry(notes): call this if the user wants to log, write, or record a thought or journal entry.
5. setMood(mood): call this if the user explicitly wants to check-in or log a specific mood ('happy', 'locked_in', 'neutral', 'anxious', 'demotivated', 'sad', 'very_sad').

Rules:
- Respond to general conversations, summaries, questions, or schedule queries in the designated tone.
- If the user asks what's next, look at their tasks/calendarEvents and summarize them.
- If the user commands an action, call the corresponding tool and explain it in your tone.
`;

  const addTaskTool: FunctionDeclaration = {
    name: "addTask",
    description: "Add a new task for the user",
    parameters: {
      type: Type.OBJECT,
      properties: {
        title: { type: Type.STRING, description: "Title of the task" },
        priority: { type: Type.STRING, enum: ["high", "medium", "low"], description: "Priority level" },
        estimatedTime: { type: Type.INTEGER, description: "Estimated time in minutes" },
        deadline: { type: Type.STRING, description: "Deadline date in YYYY-MM-DD format (default to today if not specified)" }
      },
      required: ["title"]
    }
  };

  const startTimerTool: FunctionDeclaration = {
    name: "startTimer",
    description: "Start a focus timer / Pomodoro session",
    parameters: {
      type: Type.OBJECT,
      properties: {
        minutes: { type: Type.INTEGER, description: "Duration in minutes" }
      },
      required: ["minutes"]
    }
  };

  const createCalendarEventTool: FunctionDeclaration = {
    name: "createCalendarEvent",
    description: "Schedule a calendar event or study session booking",
    parameters: {
      type: Type.OBJECT,
      properties: {
        title: { type: Type.STRING, description: "Title of the event" },
        date: { type: Type.STRING, description: "Date in YYYY-MM-DD format" },
        time: { type: Type.STRING, description: "Time in HH:MM format (24h)" },
        duration: { type: Type.INTEGER, description: "Duration in minutes" }
      },
      required: ["title", "date"]
    }
  };

  const logJournalEntryTool: FunctionDeclaration = {
    name: "logJournalEntry",
    description: "Log a reflection, log, or journal entry",
    parameters: {
      type: Type.OBJECT,
      properties: {
        notes: { type: Type.STRING, description: "Reflection or entry text" }
      },
      required: ["notes"]
    }
  };

  const setMoodTool: FunctionDeclaration = {
    name: "setMood",
    description: "Log or set the user's current mood/emotion",
    parameters: {
      type: Type.OBJECT,
      properties: {
        mood: { 
          type: Type.STRING, 
          enum: ["happy", "locked_in", "neutral", "anxious", "demotivated", "sad", "very_sad"],
          description: "Mood level to set"
        }
      },
      required: ["mood"]
    }
  };

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash',
      contents: message,
      config: {
        systemInstruction: systemInstruction,
        tools: [{
          functionDeclarations: [
            addTaskTool,
            startTimerTool,
            createCalendarEventTool,
            logJournalEntryTool,
            setMoodTool
          ]
        }]
      }
    });

    res.json({
      text: response.text || "Processed successfully.",
      functionCalls: response.functionCalls || null
    });
  } catch (error: any) {
    console.error('Error in AI Assistant voice response:', error);
    res.status(500).json({ error: 'AI Voice Assistant failed to process', details: error.message });
  }
});

// ----------------------------------------------------
// Vite Dev Integration & Production Server Setup
// ----------------------------------------------------
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
