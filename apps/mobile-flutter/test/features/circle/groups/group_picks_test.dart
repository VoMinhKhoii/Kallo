import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/features/circle/logic/groups/group_picks.dart';
import 'package:kallo_mobile/models/http/api_error.dart';
import 'package:kallo_mobile/models/social/chat_group.dart';
import 'package:kallo_mobile/models/social/circle.dart';

CircleMember _friend(String id, String name, {String status = 'accepted'}) =>
    CircleMember(
      friendshipId: 'f-$id',
      status: status,
      profile: CircleProfile(userId: id, handle: id, displayName: name),
    );

ApiError _limit([String? memberId]) => ApiError(
  'CIRCLE_LIMIT_REACHED',
  409,
  false,
  'Sarah K. đã đạt giới hạn 2 nhóm của gói miễn phí.',
  null,
  memberId,
);

void main() {
  final minh = _friend('u-minh', 'Minh Anh');
  final sarah = _friend('u-sarah', 'Sarah K.');

  test('eligible picks drop anyone missing from the latest list', () {
    expect(eligiblePicks({'u-sarah', 'u-gone', 'u-minh'}, [minh, sarah]), [
      'u-minh',
      'u-sarah',
    ]);
  });

  test('a member limit blocks only the selection it was raised for', () {
    final rejection = rejectionFor(_limit('u-sarah'), ['u-sarah', 'u-minh']);
    expect(rejection.blocks, isTrue);
    expect(activeRejection(rejection, ['u-minh', 'u-sarah']), rejection);
    expect(activeRejection(rejection, ['u-minh']), isNull);
  });

  test('any other failure stays retryable', () {
    expect(rejectionFor(Exception('offline'), ['u-minh']).blocks, isFalse);
    expect(
      rejectionFor(ApiError('FEATURE_LOCKED', 402, false, 'x'), [
        'u-minh',
      ]).blocks,
      isFalse,
    );
  });

  test('the named variation needs a submitted, known member id', () {
    final members = [minh, sarah];
    expect(
      limitedProfile(rejectionFor(_limit('u-sarah'), ['u-sarah']), members),
      sarah.profile,
    );
    expect(
      limitedProfile(rejectionFor(_limit(), ['u-sarah']), members),
      isNull,
    );
    expect(
      limitedProfile(rejectionFor(_limit('u-sarah'), ['u-minh']), members),
      isNull,
    );
    expect(
      limitedProfile(rejectionFor(_limit('u-x'), ['u-x']), members),
      isNull,
    );
  });

  test('add candidates are accepted friends outside the group', () {
    final group = const ChatGroupDetail(
      id: 'g1',
      kind: 'group',
      name: 'Lunch club',
      myRole: 'owner',
      members: [
        ChatGroupMember(userId: 'u-minh', handle: 'u-minh', role: 'member'),
      ],
    );
    final pending = _friend('u-p', 'Pending', status: 'pending');
    expect(addCandidates([minh, sarah, pending], group), [sarah]);
  });
}
