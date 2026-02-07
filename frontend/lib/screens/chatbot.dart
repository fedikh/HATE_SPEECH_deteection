// lib/screens/chatbot.dart
import 'package:flutter/material.dart';
import 'dart:convert';
import 'package:http/http.dart' as http;
import 'package:intl/intl.dart';
import 'package:uuid/uuid.dart';
import '../services/auth_service.dart';

class ChatbotScreen extends StatefulWidget {
  const ChatbotScreen({Key? key}) : super(key: key);

  @override
  _ChatbotScreenState createState() => _ChatbotScreenState();
}

class Message {
  final String id;
  final String content;
  final bool isUser;
  final DateTime timestamp;
  final String type;

  Message({
    required this.id,
    required this.content,
    required this.isUser,
    required this.timestamp,
    this.type = 'text',
  });
}

class AnalysisResult {
  final String id;
  final bool hasHateSpeechExperience;
  final String severity;
  final List<String> detectedIssues;
  final String childMood;
  final String parentAdvice;
  final Map<String, dynamic> detailedAnalysis;
  final int riskScore;
  final String priority;
  final double confidenceScore;
  final List<String> nextSteps;
  final String followUpTimeline;
  final DateTime analyzedAt;
  final String conversationId;
  final String? parentId;

  AnalysisResult({
    required this.id,
    required this.hasHateSpeechExperience,
    required this.severity,
    required this.detectedIssues,
    required this.childMood,
    required this.parentAdvice,
    required this.detailedAnalysis,
    required this.riskScore,
    required this.priority,
    required this.confidenceScore,
    required this.nextSteps,
    required this.followUpTimeline,
    required this.analyzedAt,
    required this.conversationId,
    this.parentId,
  });

  factory AnalysisResult.fromJson(Map<String, dynamic> json) {
    return AnalysisResult(
      id: json['id'] ?? const Uuid().v4(),
      hasHateSpeechExperience: json['hasHateSpeechExperience'] ?? false,
      severity: json['severity']?.toString().toLowerCase() ?? 'low',
      detectedIssues: List<String>.from(json['detectedIssues'] ?? []),
      childMood: json['childMood'] ?? 'neutral',
      parentAdvice: json['parentAdvice'] ?? 'No advice available',
      detailedAnalysis: json['detailedAnalysis'] is Map<String, dynamic>
          ? json['detailedAnalysis']
          : {},
      riskScore: (json['riskScore'] ?? 0).toInt(),
      priority: json['priority']?.toString().toLowerCase() ?? 'low',
      confidenceScore: (json['confidenceScore'] ?? 0.75).toDouble(),
      nextSteps: List<String>.from(json['nextSteps'] ?? []),
      followUpTimeline: json['followUpTimeline'] ?? '2 weeks',
      analyzedAt: DateTime.parse(
        json['analyzedAt'] ?? DateTime.now().toIso8601String(),
      ),
      conversationId: json['conversationId'] ?? '',
      parentId: json['parentId'],
    );
  }

  Color get severityColor {
    switch (severity.toLowerCase()) {
      case 'high':
        return Colors.red;
      case 'medium':
        return Colors.orange;
      case 'low':
        return Colors.green;
      default:
        return Colors.grey;
    }
  }

  IconData get priorityIcon {
    switch (priority.toLowerCase()) {
      case 'high':
        return Icons.warning;
      case 'medium':
        return Icons.info;
      case 'low':
        return Icons.check_circle;
      default:
        return Icons.help;
    }
  }

  String get formattedDate {
    return DateFormat('MMM dd, yyyy HH:mm').format(analyzedAt);
  }
}

class _ChatbotScreenState extends State<ChatbotScreen> {
  final TextEditingController _messageController = TextEditingController();
  final ScrollController _scrollController = ScrollController();
  final List<Message> _messages = [];
  final Uuid _uuid = const Uuid();
  String _conversationId = '';
  bool _isLoading = false;
  bool _isAnalyzing = false;
  AnalysisResult? _lastAnalysis;
  bool _showAnalysisCard = false;
  Map<String, dynamic>? _childData;

  static const String _baseUrl = 'http://localhost:5000';

  @override
  void initState() {
    super.initState();
    _conversationId = _uuid.v4();
    _loadChildData();
  }

  Future<void> _loadChildData() async {
    final data = await AuthService.getChildData();
    setState(() {
      _childData = data;
    });
    _initializeChat();
  }

  void _initializeChat() {
    _messages.add(
      Message(
        id: _uuid.v4(),
        content:
            "👋 **Hello! I'm SafeGuard Buddy**\n\n"
            "I'm your friendly chatbot here to talk with you about anything on your mind.\n\n"
            "**I can help you with:**\n"
            "• Talking about your day at school\n"
            "• Sharing your feelings\n"
            "• Dealing with tough situations\n"
            "• Answering your questions\n\n"
            "Everything you tell me is private and safe. Let's chat! 😊",
        isUser: false,
        timestamp: DateTime.now(),
        type: 'text',
      ),
    );

    _messages.add(
      Message(
        id: _uuid.v4(),
        content: "Hi there! What's your name and how old are you?",
        isUser: false,
        timestamp: DateTime.now(),
        type: 'question',
      ),
    );

    setState(() {});
    _scrollToBottom();
  }

  void _scrollToBottom() {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (_scrollController.hasClients) {
        _scrollController.animateTo(
          _scrollController.position.maxScrollExtent,
          duration: const Duration(milliseconds: 300),
          curve: Curves.easeOut,
        );
      }
    });
  }

  Future<void> _sendMessage(String content) async {
    if (content.isEmpty) return;

    final userMessage = Message(
      id: _uuid.v4(),
      content: content,
      isUser: true,
      timestamp: DateTime.now(),
    );

    setState(() {
      _messages.add(userMessage);
      _isLoading = true;
    });
    _scrollToBottom();

    try {
      final childData = _childData ?? await AuthService.getChildData();
      final parentId = childData?['parentId']?.toString() ?? 'anonymous';

      final response = await http.post(
        Uri.parse('$_baseUrl/api/chat/process'),
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
        },
        body: jsonEncode({
          'conversationId': _conversationId,
          'message': content,
          'parentId': parentId,
          'timestamp': DateTime.now().toIso8601String(),
        }),
      );

      if (response.statusCode == 200) {
        final data = jsonDecode(response.body);

        if (data['success']) {
          final botMessage = Message(
            id: _uuid.v4(),
            content: data['data']['reply'],
            isUser: false,
            timestamp: DateTime.now(),
            type: data['data']['triggerAnalysis'] ? 'analysis' : 'text',
          );

          setState(() {
            _messages.add(botMessage);
            _isLoading = false;
          });
          _scrollToBottom();

          if (data['data']['triggerAnalysis'] == true) {
            await _triggerAnalysis();
          }
        }
      }
    } catch (e) {
      print('Error sending message: $e');

      final errorMessage = Message(
        id: _uuid.v4(),
        content:
            "I'm having trouble connecting. Please check your internet and try again.",
        isUser: false,
        timestamp: DateTime.now(),
        type: 'text',
      );

      setState(() {
        _messages.add(errorMessage);
        _isLoading = false;
      });
      _scrollToBottom();
    }
  }

  Future<void> _triggerAnalysis() async {
    setState(() {
      _isAnalyzing = true;
    });

    try {
      final childData = _childData ?? await AuthService.getChildData();
      final parentId = childData?['parentId']?.toString() ?? 'anonymous';

      final response = await http.post(
        Uri.parse('$_baseUrl/api/chat/analyze'),
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
        },
        body: jsonEncode({
          'conversationId': _conversationId,
          'parentId': parentId,
        }),
      );

      if (response.statusCode == 200) {
        final data = jsonDecode(response.body);

        if (data['success']) {
          _lastAnalysis = AnalysisResult.fromJson(data['data']);

          final analysisMessage = Message(
            id: _uuid.v4(),
            content:
                "📊 **Analysis Complete!**\n\n"
                "I've analyzed our conversation to understand your experiences better.",
            isUser: false,
            timestamp: DateTime.now(),
            type: 'analysis',
          );

          setState(() {
            _messages.add(analysisMessage);
            _isAnalyzing = false;
            _showAnalysisCard = true;
          });
          _scrollToBottom();
        }
      }
    } catch (e) {
      print('Analysis error: $e');
      setState(() {
        _isAnalyzing = false;
      });
    }
  }

  void _clearChat() {
    setState(() {
      _conversationId = _uuid.v4();
      _messages.clear();
      _lastAnalysis = null;
      _showAnalysisCard = false;
    });
    _initializeChat();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('SafeGuard Chatbot'),
        backgroundColor: Colors.purple,
        foregroundColor: Colors.white,
        actions: [
          if (_lastAnalysis != null)
            IconButton(
              icon: const Icon(Icons.analytics),
              onPressed: () => _showAnalysisDialog(context, _lastAnalysis!),
            ),
          PopupMenuButton<String>(
            icon: const Icon(Icons.more_vert),
            onSelected: (value) {
              if (value == 'clear') {
                _clearChat();
              }
            },
            itemBuilder: (context) => [
              const PopupMenuItem(
                value: 'clear',
                child: Row(
                  children: [
                    Icon(Icons.delete, size: 20, color: Colors.red),
                    SizedBox(width: 8),
                    Text('Clear Chat', style: TextStyle(color: Colors.red)),
                  ],
                ),
              ),
            ],
          ),
        ],
      ),
      body: Stack(
        children: [
          Column(
            children: [
              if (_showAnalysisCard && _lastAnalysis != null)
                _buildAnalysisBanner(_lastAnalysis!),
              Expanded(
                child: ListView.builder(
                  controller: _scrollController,
                  padding: const EdgeInsets.all(16),
                  itemCount: _messages.length,
                  itemBuilder: (context, index) {
                    final message = _messages[index];
                    return _buildMessageBubble(message);
                  },
                ),
              ),
              if (_isLoading) _buildTypingIndicator(),
              _buildInputField(),
            ],
          ),
          if (_isAnalyzing) _buildAnalysisOverlay(),
        ],
      ),
    );
  }

  Widget _buildAnalysisBanner(AnalysisResult analysis) {
    return Container(
      padding: const EdgeInsets.all(12),
      margin: const EdgeInsets.all(8),
      decoration: BoxDecoration(
        color: analysis.severityColor.withOpacity(0.1),
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: analysis.severityColor.withOpacity(0.3)),
      ),
      child: Row(
        children: [
          Icon(analysis.priorityIcon, color: analysis.severityColor),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Analysis Complete',
                  style: TextStyle(
                    fontWeight: FontWeight.bold,
                    color: analysis.severityColor,
                  ),
                ),
                Text(
                  'Level: ${analysis.severity.toUpperCase()}',
                  style: TextStyle(fontSize: 12, color: Colors.grey[700]),
                ),
              ],
            ),
          ),
          IconButton(
            icon: const Icon(Icons.close, size: 20),
            onPressed: () {
              setState(() {
                _showAnalysisCard = false;
              });
            },
          ),
          IconButton(
            icon: const Icon(Icons.visibility, size: 20),
            onPressed: () => _showAnalysisDialog(context, analysis),
          ),
        ],
      ),
    );
  }

  Widget _buildMessageBubble(Message message) {
    return Container(
      margin: const EdgeInsets.symmetric(vertical: 4),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          if (!message.isUser)
            CircleAvatar(
              backgroundColor: Colors.purple[100],
              radius: 16,
              child: Icon(
                Icons.child_care,
                size: 16,
                color: Colors.purple[800],
              ),
            ),
          const SizedBox(width: 8),
          Expanded(
            child: Column(
              crossAxisAlignment: message.isUser
                  ? CrossAxisAlignment.end
                  : CrossAxisAlignment.start,
              children: [
                Container(
                  padding: const EdgeInsets.all(12),
                  constraints: BoxConstraints(
                    maxWidth: MediaQuery.of(context).size.width * 0.75,
                  ),
                  decoration: BoxDecoration(
                    color: message.isUser ? Colors.purple[50] : Colors.white,
                    borderRadius: BorderRadius.circular(16),
                    border: Border.all(
                      color: message.isUser
                          ? Colors.purple[200]!
                          : Colors.grey[300]!,
                    ),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      if (message.type == 'question')
                        Container(
                          margin: const EdgeInsets.only(bottom: 8),
                          padding: const EdgeInsets.symmetric(
                            horizontal: 8,
                            vertical: 4,
                          ),
                          decoration: BoxDecoration(
                            color: Colors.amber[50],
                            borderRadius: BorderRadius.circular(8),
                            border: Border.all(color: Colors.amber[200]!),
                          ),
                          child: Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Icon(
                                Icons.question_mark,
                                size: 12,
                                color: Colors.amber[700],
                              ),
                              const SizedBox(width: 4),
                              Text(
                                'Question',
                                style: TextStyle(
                                  fontSize: 10,
                                  color: Colors.amber[800],
                                  fontWeight: FontWeight.bold,
                                ),
                              ),
                            ],
                          ),
                        ),
                      if (message.type == 'analysis')
                        Container(
                          margin: const EdgeInsets.only(bottom: 8),
                          padding: const EdgeInsets.symmetric(
                            horizontal: 8,
                            vertical: 4,
                          ),
                          decoration: BoxDecoration(
                            color: Colors.green[50],
                            borderRadius: BorderRadius.circular(8),
                            border: Border.all(color: Colors.green[200]!),
                          ),
                          child: Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Icon(
                                Icons.analytics,
                                size: 12,
                                color: Colors.green[700],
                              ),
                              const SizedBox(width: 4),
                              Text(
                                'Analysis',
                                style: TextStyle(
                                  fontSize: 10,
                                  color: Colors.green[800],
                                  fontWeight: FontWeight.bold,
                                ),
                              ),
                            ],
                          ),
                        ),
                      Text(
                        message.content,
                        style: const TextStyle(
                          fontSize: 14,
                          color: Colors.black87,
                          height: 1.4,
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 4),
                Text(
                  DateFormat('HH:mm').format(message.timestamp),
                  style: const TextStyle(fontSize: 10, color: Colors.grey),
                ),
              ],
            ),
          ),
          if (message.isUser) const SizedBox(width: 8),
          if (message.isUser)
            CircleAvatar(
              backgroundColor: Colors.purple[100],
              radius: 16,
              child: Icon(Icons.person, size: 16, color: Colors.purple[800]),
            ),
        ],
      ),
    );
  }

  Widget _buildTypingIndicator() {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 8),
      child: Row(
        children: [
          Container(
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(20),
            ),
            child: Row(
              children: [
                for (int i = 0; i < 3; i++)
                  Container(
                    margin: const EdgeInsets.symmetric(horizontal: 2),
                    width: 8,
                    height: 8,
                    decoration: BoxDecoration(
                      color: Colors.purple[400],
                      shape: BoxShape.circle,
                    ),
                  ),
              ],
            ),
          ),
          const SizedBox(width: 8),
          const Text(
            'AI is thinking...',
            style: TextStyle(fontSize: 12, color: Colors.grey),
          ),
        ],
      ),
    );
  }

  Widget _buildInputField() {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.white,
        border: Border(top: BorderSide(color: Colors.grey[300]!)),
      ),
      child: Row(
        children: [
          Expanded(
            child: TextField(
              controller: _messageController,
              maxLines: null,
              decoration: const InputDecoration(
                hintText: 'Type your message here...',
                filled: true,
                border: OutlineInputBorder(
                  borderRadius: BorderRadius.all(Radius.circular(24)),
                  borderSide: BorderSide.none,
                ),
                contentPadding: EdgeInsets.symmetric(
                  horizontal: 20,
                  vertical: 12,
                ),
              ),
              onSubmitted: (value) {
                if (value.trim().isNotEmpty && !_isLoading) {
                  _sendMessage(value.trim());
                  _messageController.clear();
                }
              },
            ),
          ),
          const SizedBox(width: 8),
          Container(
            decoration: const BoxDecoration(
              shape: BoxShape.circle,
              color: Colors.purple,
            ),
            child: IconButton(
              icon: _isLoading
                  ? const SizedBox(
                      width: 20,
                      height: 20,
                      child: CircularProgressIndicator(
                        color: Colors.white,
                        strokeWidth: 2,
                      ),
                    )
                  : const Icon(Icons.send, color: Colors.white),
              onPressed: _isLoading
                  ? null
                  : () {
                      if (_messageController.text.trim().isNotEmpty) {
                        _sendMessage(_messageController.text.trim());
                        _messageController.clear();
                      }
                    },
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildAnalysisOverlay() {
    return Container(
      color: Colors.black.withOpacity(0.5),
      child: Center(
        child: Container(
          padding: const EdgeInsets.all(24),
          decoration: BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.circular(16),
          ),
          child: const Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              CircularProgressIndicator(color: Colors.purple, strokeWidth: 3),
              SizedBox(height: 16),
              Text(
                'Analyzing conversation...',
                style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold),
              ),
              SizedBox(height: 8),
              Text(
                'This will help us understand better',
                style: TextStyle(fontSize: 12, color: Colors.grey),
              ),
            ],
          ),
        ),
      ),
    );
  }

  void _showAnalysisDialog(BuildContext context, AnalysisResult analysis) {
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (context) => DraggableScrollableSheet(
        initialChildSize: 0.9,
        minChildSize: 0.5,
        maxChildSize: 0.95,
        builder: (context, scrollController) => Container(
          decoration: const BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
          ),
          child: Column(
            children: [
              Container(
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  color: analysis.severityColor.withOpacity(0.1),
                  borderRadius: const BorderRadius.vertical(
                    top: Radius.circular(20),
                  ),
                ),
                child: Row(
                  children: [
                    Icon(
                      analysis.priorityIcon,
                      size: 32,
                      color: analysis.severityColor,
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            'Conversation Analysis',
                            style: TextStyle(
                              fontSize: 18,
                              fontWeight: FontWeight.bold,
                              color: analysis.severityColor,
                            ),
                          ),
                          Text(
                            analysis.formattedDate,
                            style: const TextStyle(
                              fontSize: 12,
                              color: Colors.grey,
                            ),
                          ),
                        ],
                      ),
                    ),
                    IconButton(
                      icon: const Icon(Icons.close),
                      onPressed: () => Navigator.pop(context),
                    ),
                  ],
                ),
              ),
              Expanded(
                child: SingleChildScrollView(
                  controller: scrollController,
                  padding: const EdgeInsets.all(16),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      _buildAnalysisSection(
                        title: 'Summary',
                        icon: Icons.summarize,
                        color: analysis.severityColor,
                        children: [
                          _buildMetricCard(
                            title: 'Level',
                            value: analysis.severity.toUpperCase(),
                            color: analysis.severityColor,
                            icon: Icons.assessment,
                          ),
                          const SizedBox(height: 12),
                          Container(
                            padding: const EdgeInsets.all(12),
                            decoration: BoxDecoration(
                              color: Colors.grey[50],
                              borderRadius: BorderRadius.circular(8),
                            ),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  'What we talked about:',
                                  style: TextStyle(
                                    fontSize: 14,
                                    fontWeight: FontWeight.bold,
                                    color: Colors.grey[700],
                                  ),
                                ),
                                const SizedBox(height: 8),
                                if (analysis.detectedIssues.isNotEmpty)
                                  ...analysis.detectedIssues.map(
                                    (issue) => Padding(
                                      padding: const EdgeInsets.only(bottom: 4),
                                      child: Row(
                                        crossAxisAlignment:
                                            CrossAxisAlignment.start,
                                        children: [
                                          Icon(
                                            Icons.circle,
                                            size: 8,
                                            color: analysis.severityColor,
                                          ),
                                          const SizedBox(width: 8),
                                          Expanded(child: Text(issue)),
                                        ],
                                      ),
                                    ),
                                  ),
                              ],
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 24),
                      _buildAnalysisSection(
                        title: 'Suggestions',
                        icon: Icons.lightbulb,
                        color: Colors.amber,
                        children: [
                          Container(
                            padding: const EdgeInsets.all(12),
                            decoration: BoxDecoration(
                              color: Colors.amber[50],
                              borderRadius: BorderRadius.circular(8),
                              border: Border.all(color: Colors.amber[200]!),
                            ),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  'Remember:',
                                  style: TextStyle(
                                    fontSize: 14,
                                    fontWeight: FontWeight.bold,
                                    color: Colors.amber[800],
                                  ),
                                ),
                                const SizedBox(height: 8),
                                Text(
                                  "• You can always talk to trusted adults\n"
                                  "• It's okay to share your feelings\n"
                                  "• You're not alone in facing challenges",
                                  style: const TextStyle(fontSize: 14),
                                ),
                              ],
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 24),
                      if (analysis.nextSteps.isNotEmpty)
                        _buildAnalysisSection(
                          title: 'Next Steps',
                          icon: Icons.directions_walk,
                          color: Colors.green,
                          children: [
                            ...analysis.nextSteps.asMap().entries.map(
                              (entry) => Padding(
                                padding: EdgeInsets.only(
                                  bottom: 8,
                                  left: entry.key == 0 ? 0 : 16,
                                ),
                                child: Row(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Container(
                                      padding: const EdgeInsets.all(4),
                                      decoration: BoxDecoration(
                                        color: Colors.green[100],
                                        shape: BoxShape.circle,
                                      ),
                                      child: Text(
                                        '${entry.key + 1}',
                                        style: TextStyle(
                                          fontSize: 12,
                                          fontWeight: FontWeight.bold,
                                          color: Colors.green[800],
                                        ),
                                      ),
                                    ),
                                    const SizedBox(width: 12),
                                    Expanded(
                                      child: Text(
                                        entry.value,
                                        style: const TextStyle(fontSize: 14),
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                            ),
                          ],
                        ),
                      const SizedBox(height: 32),
                      Container(
                        padding: const EdgeInsets.all(16),
                        decoration: BoxDecoration(
                          color: Colors.purple[50],
                          borderRadius: BorderRadius.circular(12),
                        ),
                        child: Column(
                          children: [
                            Icon(
                              Icons.emoji_emotions,
                              size: 40,
                              color: Colors.purple,
                            ),
                            const SizedBox(height: 12),
                            const Text(
                              'Thanks for sharing! Remember that talking helps.',
                              textAlign: TextAlign.center,
                              style: TextStyle(
                                fontSize: 16,
                                fontWeight: FontWeight.bold,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildAnalysisSection({
    required String title,
    required IconData icon,
    required Color color,
    required List<Widget> children,
  }) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            Icon(icon, color: color),
            const SizedBox(width: 8),
            Text(
              title,
              style: TextStyle(
                fontSize: 16,
                fontWeight: FontWeight.bold,
                color: color,
              ),
            ),
          ],
        ),
        const SizedBox(height: 12),
        ...children,
      ],
    );
  }

  Widget _buildMetricCard({
    required String title,
    required String value,
    required Color color,
    required IconData icon,
  }) {
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: color.withOpacity(0.1),
        borderRadius: BorderRadius.circular(8),
        border: Border.all(color: color.withOpacity(0.3)),
      ),
      child: Row(
        children: [
          Icon(icon, color: color),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  title,
                  style: const TextStyle(fontSize: 12, color: Colors.grey),
                ),
                Text(
                  value,
                  style: TextStyle(
                    fontSize: 16,
                    fontWeight: FontWeight.bold,
                    color: color,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
