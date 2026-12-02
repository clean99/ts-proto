import { Choice } from "./field-names";

describe("nestjs oneof field names", () => {
  it("uses the same numeric member name in interfaces and codecs", () => {
    const message: Choice = {
      choice30: { $case: "messageTest_30_100", messageTest_30_100: "numeric" },
    };
    expect(Choice.decode(Choice.encode(message).finish())).toEqual(message);
    expect(Choice.toJSON(message)).toEqual({ messageTest30100: "numeric" });
    expect(Choice.fromJSON({ messageTest30100: "numeric" })).toEqual(message);
    expect(Choice.fromPartial(message)).toEqual(message);
  });
});
