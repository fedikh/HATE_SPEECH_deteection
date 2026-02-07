// lib/services/voice_detection_service.dart
import 'dart:convert';
import 'package:http/http.dart' as http;

class VoiceDetectionService {
  final String baseUrl = 'http://YOUR_SERVER_IP:5000/api/voice-detection';

  Future<Map<String, dynamic>> startMonitoring({
    required int childId,
    required String childName,
    required int parentId,
    int segmentDuration = 60,
  }) async {
    try {
      final response = await http.post(
        Uri.parse('$baseUrl/start'),
        headers: {'Content-Type': 'application/json'},
        body: json.encode({
          'child_id': childId,
          'child_name': childName,
          'parent_id': parentId,
          'segment_duration': segmentDuration,
        }),
      );

      return json.decode(response.body);
    } catch (e) {
      return {'success': false, 'message': 'Failed to start monitoring: $e'};
    }
  }

  Future<Map<String, dynamic>> stopMonitoring(int childId) async {
    try {
      final response = await http.post(Uri.parse('$baseUrl/stop/$childId'));

      return json.decode(response.body);
    } catch (e) {
      return {'success': false, 'message': 'Failed to stop monitoring: $e'};
    }
  }

  Future<Map<String, dynamic>> getStatus(int childId) async {
    try {
      final response = await http.get(Uri.parse('$baseUrl/status/$childId'));

      return json.decode(response.body);
    } catch (e) {
      return {'success': false, 'message': 'Failed to get status: $e'};
    }
  }

  Future<Map<String, dynamic>> getHistory(int childId) async {
    try {
      final response = await http.get(Uri.parse('$baseUrl/history/$childId'));

      return json.decode(response.body);
    } catch (e) {
      return {'success': false, 'message': 'Failed to get history: $e'};
    }
  }
}
