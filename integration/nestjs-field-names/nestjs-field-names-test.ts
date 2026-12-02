import { loadSync, ServiceDefinition } from "@grpc/proto-loader";
import { join } from "path";
import { HelloServiceService, TestUnaryMessage } from "./field-names";

const service = loadSync(join(__dirname, "field-names.proto"))["hello.HelloService"] as ServiceDefinition;
const method = service.TestUnary;
const message: TestUnaryMessage = { messageTest_30_100: "numeric", messageTest: "ordinary" };

describe("nestjs field names", () => {
  it("preserves typed request and response fields through proto-loader", () => {
    expect(method.requestDeserialize(method.requestSerialize(message))).toEqual(message);
    expect(method.responseDeserialize(method.responseSerialize(message))).toEqual(message);
  });

  it("uses the same names in grpc-js codecs", () => {
    const grpcMethod = HelloServiceService.testUnary;
    expect(method.requestDeserialize(grpcMethod.requestSerialize(message))).toEqual(message);
    expect(grpcMethod.requestDeserialize(method.requestSerialize(message))).toEqual(message);
    expect(method.responseDeserialize(grpcMethod.responseSerialize(message))).toEqual(message);
    expect(grpcMethod.responseDeserialize(method.responseSerialize(message))).toEqual(message);
  });

  it("keeps JSON names separate from message properties", () => {
    const json = { messageTest30100: "numeric", messageTest: "ordinary" };
    expect(TestUnaryMessage.toJSON(message)).toEqual(json);
    expect(TestUnaryMessage.fromJSON(json)).toEqual(message);
    expect(TestUnaryMessage.fromPartial(message)).toEqual(message);
    expect(TestUnaryMessage.create(message)).toEqual(message);
  });
});
