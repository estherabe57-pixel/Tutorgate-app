import { base44 } from '@/api/base44Client';
import { subjectName } from '@/lib/catalog';

/**
 * Find or create a private conversation with a tutor profile, optionally
 * sending a first message. Returns the conversation record.
 */
export async function openConversationWithTutor(tutor, user, firstMessage = '') {
  const myName = user?.full_name || user?.email || 'Parent';
  const existing = await base44.entities.Conversation.filter(
    { tutor_profile_id: tutor.id, participants: user.id },
    { limit: 1 }
  );
  let conversation = existing.items?.[0];
  if (!conversation) {
    conversation = await base44.entities.Conversation.create({
      tutor_profile_id: tutor.id,
      tutor_user_id: tutor.created_by_id,
      tutor_public_id: tutor.public_id,
      tutor_name: tutor.display_name || 'Tutor',
      subject: tutor.major_subject_name || subjectName(tutor.major_subject),
      hirer_type: 'parent',
      hirer_name: myName,
      participants: [user.id, tutor.created_by_id],
      last_message: firstMessage,
      last_message_at: new Date().toISOString(),
    });
  }
  if (firstMessage) {
    await base44.entities.Message.create({
      conversation_id: conversation.id,
      sender_id: user.id,
      sender_name: myName,
      body: firstMessage,
      participants: [user.id, tutor.created_by_id],
    });
    await base44.entities.Conversation.update(conversation.id, {
      last_message: firstMessage,
      last_message_at: new Date().toISOString(),
    });
  }
  return conversation;
}