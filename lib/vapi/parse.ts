export interface GenerateArguments {
  role?: string;
  type?: string;
  level?: string;
  techstack?: string | string[];
  amount?: string | number;
  userid?: string;
}

export interface ToolCallShape {
  id?: string;
  arguments?: unknown;
  function?: { arguments?: unknown };
}

interface ToolCallList {
  toolCalls?: ToolCallShape[];
}

export interface VapiBody {
  message?: { toolCallList?: ToolCallShape[] | ToolCallList };
  toolCall?: ToolCallShape;
  toolCalls?: ToolCallShape[];
}

export const extractToolCall = (body: VapiBody): ToolCallShape | undefined => {
  const toolCallList = body?.message?.toolCallList;
  const firstFromList = Array.isArray(toolCallList)
    ? toolCallList[0]
    : toolCallList?.toolCalls?.[0];

  return firstFromList ?? body?.toolCall ?? body?.toolCalls?.[0];
};

export const parseArguments = (
  toolCall: ToolCallShape | undefined,
  body: VapiBody,
): GenerateArguments => {
  let args: unknown =
    toolCall?.arguments ?? toolCall?.function?.arguments ?? body;

  if (typeof args === 'string') {
    try {
      args = JSON.parse(args);
    } catch {
      args = {};
    }
  }

  return (args ?? {}) as GenerateArguments;
};
