package fit.kallo.app.push.notice

import java.util.UUID

internal data class PushNotice(
  val id: String,
  val channel: NoticeChannel,
  val title: String?,
  val body: String,
  val category: String?,
  val conversationId: String?,
  val sender: NoticeSender?,
  val payload: Map<String, String>,
) {
  companion object {
    private const val PRESENTATION = "n_"

    fun from(data: Map<String, String>): PushNotice? {
      fun shown(key: String) = data[PRESENTATION + key]?.takeIf { it.isNotBlank() }
      val body = shown("body") ?: return null
      val senderId = shown("sender_id")
      val senderName = shown("sender_name")
      val conversationId = shown("conversation_id")
      return PushNotice(
        id = shown("tag") ?: UUID.randomUUID().toString(),
        channel = NoticeChannel.of(data["type"].orEmpty()),
        title = shown("title"),
        body = body,
        category = shown("category"),
        conversationId = conversationId,
        sender = if (senderId == null || senderName == null) null else NoticeSender(
          id = senderId,
          name = senderName,
          avatarUrl = shown("sender_avatar_url")?.takeIf { it.startsWith("https://") },
          tintKey = shown("sender_tint_key") ?: senderId,
          conversationId = conversationId ?: "person:$senderId",
        ),
        payload = data.filterKeys { !it.startsWith(PRESENTATION) },
      )
    }
  }
}

internal data class NoticeSender(
  val id: String,
  val name: String,
  val avatarUrl: String?,
  val tintKey: String,
  val conversationId: String,
)
