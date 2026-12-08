import { describe, expect, it } from 'vitest';
import { uploadInlinePayload } from '../src/runtime/anna';

describe('upload.inline payload', () => {
  it('uses the host-level snake_case contract with a whitelisted purpose', () => {
    expect(
      uploadInlinePayload({ bytes_b64: 'UEsDBA==', mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', filename: 'deck.pptx' }),
    ).toEqual({
      filename: 'deck.pptx',
      mime_type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      content_b64: 'UEsDBA==',
      purpose: 'user_artifact',
    });
  });

  it('defaults the filename when none is given', () => {
    expect(uploadInlinePayload({ bytes_b64: 'AA==', mime: 'application/octet-stream' }).filename).toBe('deckpilot.pptx');
  });
});
