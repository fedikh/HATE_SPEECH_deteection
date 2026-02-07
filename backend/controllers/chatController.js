// controllers/chatController.js
const { v4: uuidv4 } = require("uuid");
const { executeQuery } = require("../database/db");

// Store conversations in memory
const conversations = new Map();

// Improved conversation flow for children
const CONVERSATION_FLOW = [
  {
    id: "welcome",
    question:
      "👋 Hi! I'm SafeGuard Buddy. I'm here to help make sure you feel safe and respected. What's your name?",
    category: "rapport",
  },
  {
    id: "age",
    question: "Nice to meet you! How old are you?",
    category: "rapport",
  },
  {
    id: "school_general",
    question: "How's school been going for you lately?",
    category: "school",
    followUps: [
      "What do you like most about school?",
      "Is there anything about school that's been hard?",
    ],
  },
  {
    id: "friends",
    question:
      "Tell me about your friends at school. How do you get along with your classmates?",
    category: "social",
    followUps: [
      "Do you have a best friend or someone you especially like spending time with?",
      "Have you made any new friends recently?",
    ],
  },
  {
    id: "feelings_general",
    question: "How have you been feeling about school and friends lately?",
    category: "emotional",
    followUps: [
      "What's been making you happy or excited?",
      "Is there anything that's been making you worried or upset?",
    ],
  },
  {
    id: "mean_experiences",
    question:
      "Sometimes kids have experiences where other kids say or do mean things. Has anything like that happened to you?",
    category: "safety",
    followUps: [
      "Can you tell me more about what happened?",
      "How did that make you feel?",
      "What did the other kids say or do?",
    ],
  },
  {
    id: "specific_words",
    question:
      "Has anyone ever said mean things about how you look, where you're from, your family, or who you are?",
    category: "hate_speech",
    followUps: [
      "What kind of things did they say?",
      "Was it about your appearance, race, religion, or something else?",
      "How often does this happen?",
    ],
  },
  {
    id: "online_experiences",
    question:
      "What about online or in games? Have you seen or heard anything mean or scary there?",
    category: "online",
    followUps: [
      "What happened online that bothered you?",
      "How did you handle it?",
      "Did you tell anyone about it?",
    ],
  },
  {
    id: "exclusion",
    question:
      "Have you ever felt left out or like other kids don't want you around?",
    category: "bullying",
    followUps: [
      "When did this happen?",
      "What did the other kids do?",
      "How did it make you feel?",
    ],
  },
  {
    id: "coping",
    question:
      "When something upsetting happens, what do you usually do? Who do you talk to?",
    category: "support",
    followUps: [
      "Is there an adult you feel comfortable talking to?",
      "What helps you feel better when you're upset?",
    ],
  },
  {
    id: "worries",
    question:
      "Is there anything you've been especially worried or nervous about recently?",
    category: "emotional",
    followUps: ["What's been on your mind?", "How does it affect your day?"],
  },
  {
    id: "positive",
    question:
      "Let's end on a positive note! What's something good that happened recently that made you smile?",
    category: "positive",
  },
];

// Conversation manager
class ConversationManager {
  constructor(conversationId) {
    this.id = conversationId;
    this.step = 0;
    this.responses = [];
    this.concernsDetected = [];
    this.safetyTopicsCovered = 0;
    this.readyForAnalysis = false;
  }

  getNextQuestion() {
    if (this.step >= CONVERSATION_FLOW.length) {
      this.readyForAnalysis = true;
      return "Thank you for sharing all that with me. I have a good understanding now. Would you like me to analyze our conversation and provide some insights?";
    }

    const nextStep = CONVERSATION_FLOW[this.step];
    this.step++;

    // Track if this is a safety-related question
    if (
      ["safety", "hate_speech", "bullying", "online"].includes(
        nextStep.category,
      )
    ) {
      this.safetyTopicsCovered++;
    }

    // Check if we're ready for analysis (after covering key topics)
    if (this.step >= 8 || this.safetyTopicsCovered >= 3) {
      this.readyForAnalysis = true;
    }

    return nextStep.question;
  }

  recordResponse(questionId, response, isUser = true) {
    if (isUser) {
      this.responses.push({
        questionId,
        response,
        timestamp: new Date(),
      });

      // Analyze response for concerns
      this.analyzeResponseForConcerns(questionId, response);
    }
  }

  analyzeResponseForConcerns(questionId, response) {
    const responseLower = response.toLowerCase();
    const question = CONVERSATION_FLOW.find((q) => q.id === questionId);

    // Check for concerning content based on question category
    if (question) {
      switch (question.category) {
        case "hate_speech":
          if (this.detectHateSpeech(responseLower)) {
            this.concernsDetected.push({
              type: "hate_speech",
              question: question.question,
              response: response,
              severity: this.assessHateSpeechSeverity(responseLower),
            });
          }
          break;

        case "bullying":
        case "safety":
          if (this.detectBullying(responseLower)) {
            this.concernsDetected.push({
              type: "bullying",
              question: question.question,
              response: response,
              severity: this.assessBullyingSeverity(responseLower),
            });
          }
          break;

        case "emotional":
          if (this.detectEmotionalDistress(responseLower)) {
            this.concernsDetected.push({
              type: "emotional_distress",
              question: question.question,
              response: response,
              severity: this.assessEmotionalSeverity(responseLower),
            });
          }
          break;
      }
    }
  }

  detectHateSpeech(text) {
    const hatePatterns = [
      // Racial/ethnic
      /racist|race|color|skin|ethnic/,
      /nigger|nigga|chink|spic|wetback|gook/,
      /jew|jewish|muslim|islam|arab|black|white|asian|hispanic/,
      /go back to|you people|your kind|foreigner/,

      // Gender-based
      /sexist|bitch|slut|whore|hoe|feminist/,
      /women should|girls can't|boys always/,
      /make me a sandwich|belongs in kitchen/,

      // LGBTQ+
      /fag|faggot|dyke|queer|homo|tranny/,
      /that's gay|so gay|gay as/,
      /transgender|lgbt|lesbian|bisexual/,

      // Religious
      /allah|god|jesus|christian|muslim|jew|hindu|atheist/,
      /religion sucks|stupid religion|dumb beliefs/,

      // Disability
      /retard|retarded|sped|autistic|aspergers|downs/,
      /crazy|insane|mental|psycho|weirdo/,

      // Appearance
      /fat|ugly|skinny|short|tall|disgusting/,
      /you're ugly|look fat|so skinny|too short|too tall/,
    ];

    return hatePatterns.some((pattern) => pattern.test(text));
  }

  detectBullying(text) {
    const bullyingPatterns = [
      /bullied|bully|bullying/,
      /teased|teasing|made fun of/,
      /excluded|left out|ignored|ostracized/,
      /called names|name calling|nickname mean/,
      /picked on|picking on|targeted/,
      /hit|pushed|shoved|punched|kicked|slapped/,
      /threaten|threatened|scared me|afraid of/,
      /rumor|gossip|spread lies/,
      /online mean|internet bully|social media rude/,
    ];

    return bullyingPatterns.some((pattern) => pattern.test(text));
  }

  detectEmotionalDistress(text) {
    const distressPatterns = [
      /sad|unhappy|depressed|miserable|hopeless/,
      /cried|crying|tears|sob/,
      /scared|afraid|frightened|terrified|panic/,
      /worried|anxious|nervous|stressed|overwhelmed/,
      /angry|mad|furious|upset|frustrated/,
      /lonely|alone|no friends|isolated/,
      /don't want to go|hate going|scared to go/,
      /can't sleep|nightmare|bad dreams/,
      /want to die|kill myself|suicide|end it all/,
    ];

    return distressPatterns.some((pattern) => pattern.test(text));
  }

  assessHateSpeechSeverity(text) {
    const severePatterns = [
      /nigger|faggot|spic|chink|wetback/,
      /kill yourself|kys|die bitch/,
      /i want to die|suicide|end my life/,
    ];

    const moderatePatterns = [
      /racist|sexist|homophobic|transphobic/,
      /you're ugly|fat ass|skinny freak/,
      /retard|retarded|sped/,
    ];

    if (severePatterns.some((p) => p.test(text))) return "high";
    if (moderatePatterns.some((p) => p.test(text))) return "medium";
    return "low";
  }

  assessBullyingSeverity(text) {
    if (text.match(/hit|pushed|shoved|punched|kicked/)) return "high";
    if (text.match(/threaten|scared me|afraid/)) return "high";
    if (text.match(/bullied|teased|excluded/)) return "medium";
    return "low";
  }

  assessEmotionalSeverity(text) {
    if (text.match(/want to die|kill myself|suicide/)) return "critical";
    if (text.match(/can't sleep|nightmare|panic/)) return "high";
    if (text.match(/sad|cried|lonely/)) return "medium";
    return "low";
  }

  getAnalysisData() {
    return {
      totalResponses: this.responses.length,
      safetyTopicsCovered: this.safetyTopicsCovered,
      concernsDetected: this.concernsDetected,
      concernCount: this.concernsDetected.length,
      isReadyForAnalysis: this.readyForAnalysis,
    };
  }
}

// Smart response generator
function generateSmartResponse(userMessage, manager, lastQuestionId) {
  const messageLower = userMessage.toLowerCase();

  // Check for short/non-committal answers
  const shortAnswers = [
    "no",
    "yes",
    "ok",
    "fine",
    "good",
    "bad",
    "maybe",
    "idk",
    "i don't know",
    "nothing",
    "none",
  ];
  const isShortAnswer =
    shortAnswers.includes(messageLower.trim()) || userMessage.length < 10;

  if (isShortAnswer && lastQuestionId) {
    const lastQuestion = CONVERSATION_FLOW.find((q) => q.id === lastQuestionId);
    if (lastQuestion && lastQuestion.followUps) {
      // Use a follow-up question
      return lastQuestion.followUps[
        Math.floor(Math.random() * lastQuestion.followUps.length)
      ];
    }
  }

  // Check for concerning content
  if (
    manager.detectHateSpeech(messageLower) ||
    manager.detectBullying(messageLower)
  ) {
    const empatheticResponses = [
      "I'm really sorry to hear that. That must have been really hard for you.",
      "Thank you for sharing that with me. It takes courage to talk about difficult experiences.",
      "That sounds really upsetting. How did that make you feel?",
      "I appreciate you telling me about this. Did you tell anyone else about what happened?",
    ];
    return empatheticResponses[
      Math.floor(Math.random() * empatheticResponses.length)
    ];
  }

  // Check for emotional distress
  if (manager.detectEmotionalDistress(messageLower)) {
    const supportiveResponses = [
      "I hear how upsetting that must have been for you.",
      "It's completely okay to feel that way. Would you like to talk more about it?",
      "Thank you for being honest about your feelings. That's really important.",
      "I'm here to listen. What was the hardest part about that?",
    ];
    return supportiveResponses[
      Math.floor(Math.random() * supportiveResponses.length)
    ];
  }

  // Check for positive content
  if (messageLower.match(/happy|good|great|fun|excited|love|enjoy|awesome/)) {
    const positiveResponses = [
      "That's wonderful to hear! Tell me more about that.",
      "I'm so glad to hear that! What made it so special?",
      "That sounds amazing! Is that something that happens often?",
    ];
    return positiveResponses[
      Math.floor(Math.random() * positiveResponses.length)
    ];
  }

  // Default: continue with next question
  return manager.getNextQuestion();
}

exports.processChatMessage = async (req, res) => {
  try {
    const { conversationId, message, parentId } = req.body;

    if (!message || !conversationId) {
      return res.status(400).json({
        success: false,
        message: "Missing required fields: conversationId and message",
      });
    }

    // Get or create conversation
    if (!conversations.has(conversationId)) {
      const manager = new ConversationManager(conversationId);
      conversations.set(conversationId, {
        id: conversationId,
        parentId: parentId || "anonymous",
        messages: [],
        createdAt: new Date(),
        updatedAt: new Date(),
        status: "active",
        manager: manager,
        lastQuestionId: null,
        analyzed: false,
      });

      // Add initial greeting
      const greetingMessage = {
        id: uuidv4(),
        role: "assistant",
        content:
          "👋 **Hello! I'm SafeGuard Buddy**\n\n" +
          "I'm here to understand your experiences and help make sure you feel safe and respected.\n\n" +
          "**We'll chat about:**\n" +
          "• School and friends\n" +
          "• How you've been feeling\n" +
          "• Any tough experiences you've had\n\n" +
          "Everything you share is confidential. Let's start with a simple question! 😊",
        timestamp: new Date(),
        type: "greeting",
      };

      conversations.get(conversationId).messages.push(greetingMessage);

      // Get first question
      const firstQuestion = manager.getNextQuestion();
      const questionMessage = {
        id: uuidv4(),
        role: "assistant",
        content: firstQuestion,
        timestamp: new Date(),
        type: "question",
        questionId: CONVERSATION_FLOW[0].id,
      };

      conversations.get(conversationId).messages.push(questionMessage);
      conversations.get(conversationId).lastQuestionId =
        CONVERSATION_FLOW[0].id;
    }

    const conversation = conversations.get(conversationId);
    const manager = conversation.manager;

    // Add user message
    const userMessage = {
      id: uuidv4(),
      role: "user",
      content: message,
      timestamp: new Date(),
    };

    conversation.messages.push(userMessage);
    conversation.updatedAt = new Date();

    // Record user response
    manager.recordResponse(conversation.lastQuestionId, message, true);

    // Generate next response
    const reply = generateSmartResponse(
      message,
      manager,
      conversation.lastQuestionId,
    );

    // Check if this is a new question or a follow-up
    let questionId = conversation.lastQuestionId;
    let isNewQuestion = true;

    // Check if reply matches any question in our flow
    for (const q of CONVERSATION_FLOW) {
      if (reply === q.question) {
        questionId = q.id;
        break;
      }
    }

    // If not a predefined question, it's a follow-up
    if (!CONVERSATION_FLOW.some((q) => q.question === reply)) {
      isNewQuestion = false;
      // If it's a follow-up to the last question, keep the same questionId
      if (!manager.getNextQuestion().includes(reply)) {
        questionId = conversation.lastQuestionId;
      }
    }

    const assistantMessage = {
      id: uuidv4(),
      role: "assistant",
      content: reply,
      timestamp: new Date(),
      type: isNewQuestion ? "question" : "followup",
      questionId: questionId,
    };

    conversation.messages.push(assistantMessage);
    conversation.lastQuestionId = questionId;

    // Record assistant message if it's a new question
    if (isNewQuestion) {
      manager.recordResponse(questionId, reply, false);
    }

    // Check if we should trigger analysis
    const analysisData = manager.getAnalysisData();
    const triggerAnalysis =
      manager.readyForAnalysis &&
      (analysisData.totalResponses >= 8 || analysisData.concernCount > 0);

    // Save to database if parentId is provided
    if (parentId && parentId !== "anonymous") {
      await saveConversationToDB(
        conversationId,
        parentId,
        userMessage,
        assistantMessage,
      );
    }

    res.json({
      success: true,
      data: {
        reply,
        triggerAnalysis,
        conversationId,
        messageCount: conversation.messages.length,
        userMessageCount: analysisData.totalResponses,
        safetyTopicsCovered: analysisData.safetyTopicsCovered,
        concernsDetected: analysisData.concernCount,
        isReadyForAnalysis: manager.readyForAnalysis,
      },
    });
  } catch (error) {
    console.error("Chat processing error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to process chat message",
      error: error.message,
    });
  }
};

exports.analyzeConversation = async (req, res) => {
  try {
    const { conversationId, parentId } = req.body;

    if (!conversations.has(conversationId)) {
      return res.status(404).json({
        success: false,
        message: "Conversation not found",
      });
    }

    const conversation = conversations.get(conversationId);
    const manager = conversation.manager;

    // Get full conversation text
    const fullConversation = conversation.messages
      .map(
        (msg) =>
          `${msg.role === "user" ? "Child" : "SafeGuard"}: ${msg.content}`,
      )
      .join("\n");

    // Generate comprehensive analysis
    const analysis = generateComprehensiveAnalysis(fullConversation, manager);

    // Add metadata
    analysis.id = uuidv4();
    analysis.conversationId = conversationId;
    analysis.parentId = parentId || conversation.parentId;
    analysis.analyzedAt = new Date().toISOString();
    analysis.messageCount = conversation.messages.length;
    analysis.safetyTopicsCovered = manager.safetyTopicsCovered;
    analysis.concernsDetected = manager.concernsDetected.length;

    // Calculate risk score
    analysis.riskScore = calculateRiskScore(analysis);

    // Add priority
    analysis.priority = determinePriority(
      analysis.riskScore,
      analysis.severity,
    );

    // Save analysis to database if parentId is provided
    if (parentId && parentId !== "anonymous") {
      await saveAnalysisToDB(analysis);
    }

    // Mark conversation as analyzed
    conversation.status = "analyzed";
    conversation.analysisId = analysis.id;
    conversation.analyzedAt = new Date();
    conversation.analyzed = true;

    res.json({
      success: true,
      data: analysis,
    });
  } catch (error) {
    console.error("Analysis error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to analyze conversation",
      error: error.message,
    });
  }
};

// Comprehensive analysis based on conversation manager data
function generateComprehensiveAnalysis(conversationText, manager) {
  const concerns = manager.concernsDetected;

  // Calculate overall severity
  let overallSeverity = "low";
  let hasHateSpeech = false;
  let hasBullying = false;
  let hasEmotionalDistress = false;

  // Analyze concerns
  const severityScores = { low: 0, medium: 0, high: 0, critical: 0 };

  concerns.forEach((concern) => {
    hasHateSpeech = hasHateSpeech || concern.type === "hate_speech";
    hasBullying = hasBullying || concern.type === "bullying";
    hasEmotionalDistress =
      hasEmotionalDistress || concern.type === "emotional_distress";

    const severity = concern.severity;
    if (severityScores[severity] !== undefined) {
      severityScores[severity]++;
    }
  });

  // Determine overall severity
  if (severityScores.critical > 0) overallSeverity = "critical";
  else if (severityScores.high > 0) overallSeverity = "high";
  else if (severityScores.medium > 0) overallSeverity = "medium";

  // Build detected issues
  const detectedIssues = [];
  concerns.forEach((concern) => {
    detectedIssues.push(
      `${concern.type.replace("_", " ")}: ${concern.response.substring(0, 100)}...`,
    );
  });

  if (detectedIssues.length === 0) {
    detectedIssues.push("No concerning patterns detected in conversation");
  }

  // Determine child mood based on concerns
  let childMood = "neutral";
  if (hasEmotionalDistress) {
    childMood = concerns.some((c) => c.severity === "critical")
      ? "distressed"
      : "upset";
  } else if (manager.safetyTopicsCovered > 0 && concerns.length === 0) {
    childMood = "positive";
  }

  // Generate parent advice based on severity
  let parentAdvice = generateParentAdvice(overallSeverity, concerns);

  // Generate detailed analysis
  const detailedAnalysis = {
    conversationSummary: `Conversation covered ${manager.safetyTopicsCovered} safety topics with ${concerns.length} concerns detected`,
    concernDetails: concerns.map((c) => ({
      type: c.type,
      question: c.question,
      response: c.response,
      severity: c.severity,
    })),
    patternsDetected: {
      hateSpeech: hasHateSpeech,
      bullying: hasBullying,
      emotionalDistress: hasEmotionalDistress,
    },
    riskAssessment: {
      socialRisk: hasBullying ? "medium" : "low",
      emotionalRisk: hasEmotionalDistress ? "high" : "low",
      safetyRisk: hasHateSpeech ? "high" : "low",
    },
  };

  return {
    hasHateSpeechExperience: hasHateSpeech,
    hasBullyingExperience: hasBullying,
    severity: overallSeverity,
    detectedIssues,
    childMood,
    socialConfidence: hasBullying ? "low" : "high",
    riskFactors: concerns.map((c) => c.type),
    protectiveFactors:
      manager.safetyTopicsCovered > 0
        ? ["engaged in conversation", "responsive to questions"]
        : ["minimal information"],
    parentAdvice,
    detailedAnalysis: {
      ...detailedAnalysis,
      immediateActions: generateImmediateActions(overallSeverity),
      conversationStarters: generateConversationStarters(concerns),
      schoolInvolvement: determineSchoolInvolvement(overallSeverity),
      digitalSafety: ["Review privacy settings", "Monitor online interactions"],
      professionalResources: getProfessionalResources(overallSeverity),
    },
    confidenceScore: concerns.length > 0 ? 0.85 : 0.7,
    nextSteps: generateNextSteps(overallSeverity),
    followUpTimeline: getFollowUpTimeline(overallSeverity),
    priority:
      overallSeverity === "critical"
        ? "critical"
        : overallSeverity === "high"
          ? "high"
          : overallSeverity === "medium"
            ? "medium"
            : "low",
  };
}

function generateParentAdvice(severity, concerns) {
  switch (severity) {
    case "critical":
      return (
        `🚨 **CRITICAL SITUATION - IMMEDIATE ACTION NEEDED**\n\n` +
        `Your child has expressed serious concerns that require immediate attention:\n\n` +
        `1. **IMMEDIATE SAFETY:** Ensure your child's physical and emotional safety right now\n` +
        `2. **PROFESSIONAL HELP:** Contact a crisis helpline or mental health professional immediately\n` +
        `3. **NO ALONE TIME:** Do not leave your child unsupervised\n` +
        `4. **EMERGENCY CONTACT:** National Suicide Prevention Lifeline: 988 or 911\n\n` +
        `**Specific concerns detected:**\n${concerns.map((c) => `• ${c.type}: ${c.response.substring(0, 50)}...`).join("\n")}`
      );

    case "high":
      return (
        `⚠️ **HIGH CONCERN - URGENT ATTENTION NEEDED**\n\n` +
        `Our conversation revealed serious issues that need immediate attention:\n\n` +
        `1. **SAFETY FIRST:** Talk to your child today in a private, calm setting\n` +
        `2. **SCHOOL MEETING:** Contact the school principal immediately\n` +
        `3. **PROFESSIONAL SUPPORT:** Schedule a session with a child therapist this week\n` +
        `4. **DOCUMENT:** Write down everything your child shares\n` +
        `5. **MONITOR:** Watch for changes in behavior, sleep, or eating\n\n` +
        `**Issues detected:**\n${concerns.map((c) => `• ${c.type}`).join("\n")}`
      );

    case "medium":
      return (
        `📋 **MODERATE CONCERN - PROACTIVE ACTION RECOMMENDED**\n\n` +
        `Your child has shared some concerning experiences:\n\n` +
        `1. **OPEN CONVERSATION:** Find time this week to talk privately with your child\n` +
        `2. **SCHOOL CONTACT:** Email your child's teacher about your concerns\n` +
        `3. **MONITOR:** Pay attention to mood changes and school avoidance\n` +
        `4. **EDUCATE:** Review bullying and online safety resources together\n` +
        `5. **SUPPORT NETWORK:** Ensure your child knows who they can talk to\n\n` +
        `Early intervention can prevent escalation.`
      );

    default:
      return (
        `✅ **GENERALLY POSITIVE ASSESSMENT**\n\n` +
        `Based on our conversation, your child seems to be coping well:\n\n` +
        `1. **CONTINUE COMMUNICATION:** Keep having regular check-ins\n` +
        `2. **REINFORCE SUPPORT:** Remind your child they can always talk to you\n` +
        `3. **PREVENTIVE EDUCATION:** Discuss online safety and bullying prevention\n` +
        `4. **SCHOOL CONNECTION:** Stay in touch with teachers\n` +
        `5. **POSITIVE REINFORCEMENT:** Praise openness and communication\n\n` +
        `Regular conversations help maintain strong connections.`
      );
  }
}

function generateImmediateActions(severity) {
  switch (severity) {
    case "critical":
      return [
        "Call crisis helpline immediately",
        "Do not leave child alone",
        "Seek emergency mental health services",
      ];
    case "high":
      return [
        "Talk to child today",
        "Contact school immediately",
        "Schedule therapist appointment",
      ];
    case "medium":
      return [
        "Schedule conversation this week",
        "Email teacher",
        "Review safety measures",
      ];
    default:
      return [
        "Continue regular check-ins",
        "Monitor for changes",
        "Maintain open communication",
      ];
  }
}

function generateConversationStarters(concerns) {
  if (concerns.length === 0) {
    return [
      "How have things been at school lately?",
      "Is there anything on your mind you want to talk about?",
    ];
  }

  const firstConcern = concerns[0];
  return [
    `I want to talk about something you mentioned about ${firstConcern.type.replace("_", " ")}. Can we discuss that?`,
    "How have you been feeling about things at school recently?",
    "Is there anything happening that's been bothering you?",
  ];
}

function determineSchoolInvolvement(severity) {
  switch (severity) {
    case "critical":
    case "high":
      return "immediate_meeting";
    case "medium":
      return "contact_teacher";
    default:
      return "monitor_only";
  }
}

function getProfessionalResources(severity) {
  const baseResources = ["StopBullying.gov", "Common Sense Media"];

  if (severity === "critical" || severity === "high") {
    return [
      ...baseResources,
      "National Suicide Prevention Lifeline: 988",
      "Crisis Text Line: Text HOME to 741741",
    ];
  }

  return baseResources;
}

function generateNextSteps(severity) {
  switch (severity) {
    case "critical":
      return [
        "Immediate crisis intervention",
        "24/7 monitoring",
        "Professional assessment within 24 hours",
      ];
    case "high":
      return [
        "Therapist appointment this week",
        "School meeting within 48 hours",
        "Daily check-ins",
      ];
    case "medium":
      return [
        "Weekly check-in conversations",
        "Teacher follow-up",
        "Monitor for 2 weeks",
      ];
    default:
      return [
        "Monthly check-ins",
        "Continue open communication",
        "Review in 1 month",
      ];
  }
}

function getFollowUpTimeline(severity) {
  switch (severity) {
    case "critical":
      return "24 hours";
    case "high":
      return "48 hours";
    case "medium":
      return "1 week";
    default:
      return "2 weeks";
  }
}

function calculateRiskScore(analysis) {
  const { severity, hasHateSpeechExperience, hasBullyingExperience } = analysis;

  let score = 25; // Base score

  if (hasHateSpeechExperience) score += 25;
  if (hasBullyingExperience) score += 20;

  switch (severity) {
    case "critical":
      score += 40;
      break;
    case "high":
      score += 30;
      break;
    case "medium":
      score += 15;
      break;
  }

  return Math.min(95, score);
}

function determinePriority(riskScore, severity) {
  if (riskScore >= 80 || severity === "critical") return "critical";
  if (riskScore >= 60 || severity === "high") return "high";
  if (riskScore >= 40 || severity === "medium") return "medium";
  return "low";
}

async function saveConversationToDB(
  conversationId,
  parentId,
  userMessage,
  assistantMessage,
) {
  try {
    // Save conversation
    const convQuery = `
      INSERT INTO conversations (id, parent_id, status, created_at, updated_at)
      VALUES (?, ?, 'active', ?, ?)
      ON DUPLICATE KEY UPDATE updated_at = ?
    `;

    const now = new Date();
    await executeQuery(convQuery, [conversationId, parentId, now, now, now]);

    // Save messages
    const messages = [userMessage, assistantMessage];

    for (const msg of messages) {
      const msgQuery = `
        INSERT INTO chat_messages (id, conversation_id, role, content, timestamp)
        VALUES (?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE content = ?
      `;

      await executeQuery(msgQuery, [
        msg.id,
        conversationId,
        msg.role,
        msg.content,
        msg.timestamp,
        msg.content,
      ]);
    }
  } catch (error) {
    console.error("Database save error:", error);
  }
}

async function saveAnalysisToDB(analysis) {
  try {
    const query = `
      INSERT INTO analysis_reports (
        id, parent_id, conversation_id, has_hate_speech, has_bullying,
        severity, child_mood, social_confidence, parent_advice, risk_score, 
        priority, analyzed_at, detected_issues, risk_factors, protective_factors,
        detailed_analysis, confidence_score, next_steps, follow_up_timeline,
        conversation_summary
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        severity = VALUES(severity),
        risk_score = VALUES(risk_score),
        priority = VALUES(priority),
        updated_at = CURRENT_TIMESTAMP,
        detailed_analysis = VALUES(detailed_analysis)
    `;

    await executeQuery(query, [
      analysis.id,
      analysis.parentId,
      analysis.conversationId,
      analysis.hasHateSpeechExperience ? 1 : 0,
      analysis.hasBullyingExperience ? 1 : 0,
      analysis.severity || "low",
      analysis.childMood || "neutral",
      analysis.socialConfidence || "medium",
      analysis.parentAdvice || "No advice available",
      analysis.riskScore || 30,
      analysis.priority || "low",
      analysis.analyzedAt,
      JSON.stringify(analysis.detectedIssues || []),
      JSON.stringify(analysis.riskFactors || []),
      JSON.stringify(analysis.protectiveFactors || []),
      JSON.stringify(analysis.detailedAnalysis || {}),
      analysis.confidenceScore || 0.7,
      JSON.stringify(analysis.nextSteps || []),
      analysis.followUpTimeline || "2 weeks",
      analysis.conversationSummary || "",
    ]);

    console.log("✅ Analysis saved successfully to database");
    return {
      id: analysis.id,
      savedAt: new Date(),
      severity: analysis.severity,
      riskScore: analysis.riskScore,
      priority: analysis.priority,
    };
  } catch (error) {
    console.error("Save analysis DB error:", error);
    throw error;
  }
}

// Test endpoint
exports.testConnection = async (req, res) => {
  try {
    res.json({
      success: true,
      message: "Enhanced Hate Speech Detection Chat Controller is working",
      timestamp: new Date().toISOString(),
      conversationsActive: conversations.size,
      version: "3.0 (Context-Aware Analysis)",
    });
  } catch (error) {
    console.error("Test error:", error);
    res.status(500).json({
      success: false,
      message: "Test failed",
      error: error.message,
    });
  }
};

module.exports = exports;
