import '../../../features/circle/circle_feed_test_support.dart';
import 'fixtures.dart';
import 'nutrition_fixture.dart';

/// [paid] makes the viewer a paying subscriber; the default holds Premium
/// through a complimentary grant, which still shows the purchase face.
FakeApiClient fixtureApi(PoseFixtures f, {bool paid = false}) => FakeApiClient((
  request,
) {
  final path = Uri.parse(request.path).path;
  return switch (path) {
    '/api/v1/dashboard' => f.dashboard,
    '/api/v1/dashboard/heatmap' =>
      request.path.contains('range=371d') ? f.heatmapOver(53) : f.heatmap,
    '/api/v1/weight/summary' =>
      request.path.contains('range=371d') ? f.weightYear : f.weightHistory,
    '/api/v1/logging/day' => f.dayFor(
      Uri.parse(request.path).queryParameters['date'],
    ),
    '/api/v1/onboarding/profile' => f.profile,
    '/api/v1/nutrition/overview' => nutritionFixture(f),
    '/api/v1/groups/profile' => {'profile': f.circleProfile},
    '/api/v1/groups/feed' => {'feed': f.posts},
    '/api/v1/groups/shares/thread-detail' => {'entry': f.thread},
    '/api/v1/groups/friends/feed' => {'entries': f.posts, 'nextCursor': null},
    '/api/v1/groups/friends/read-marker' => {
      'lastReadAt': '${f.date(0)}T00:00:00Z',
    },
    '/api/v1/groups/friends' => {
      'circle': [
        for (var i = 0; i < 2; i++)
          {
            'friendshipId': 'edge-$i',
            'status': 'accepted',
            'profile': f.posts[i]['friend'],
          },
      ],
    },
    '/api/v1/groups/invites' => {'invites': <dynamic>[]},
    '/api/v1/invites/pose-invite' => {
      'kind': 'friend',
      'status': 'open',
      'from': f.posts[0]['friend']['displayName'],
    },
    '/api/v1/chat-groups' => {'groups': <dynamic>[]},
    '/api/v1/meals/dates' => [for (var i = 0; i < 30; i++) f.date(i)],
    '/api/v1/account/entitlements' => {
      'tier': 'premium',
      'complimentary': !paid,
      'purchasesEnabled': false,
      'enforcementEnabled': false,
    },
    _ => unexpectedRequest(request),
  };
});
