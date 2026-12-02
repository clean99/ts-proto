import { maybeSnakeToCamel, camelCaseGrpc, camelToSnake } from "../src/case";
import { optionsFromParameter } from "../src/options";
import { loadSync, ServiceDefinition } from "@grpc/proto-loader";
import { join } from "path";
import { getFieldJsonName, getFieldName } from "../src/utils";

const keys = optionsFromParameter("snakeToCamel=keys");

describe("case", () => {
  it("converts snake to camel by default", () => {
    expect(maybeSnakeToCamel("foo_bar", optionsFromParameter(undefined))).toEqual("fooBar");
  });

  it("leaves as-is if snakeToCamel is false", () => {
    expect(maybeSnakeToCamel("foo_bar", optionsFromParameter("snakeToCamel=false"))).toEqual("foo_bar");
  });

  it("de-upper cases", () => {
    expect(maybeSnakeToCamel("FOO_BAR", keys)).toEqual("fooBar");
  });

  it("leaves existing mixed cases", () => {
    expect(maybeSnakeToCamel("clientI_d", keys)).toEqual("clientID");
    expect(maybeSnakeToCamel("menu_calendarI_d", keys)).toEqual("menuCalendarID");
    expect(maybeSnakeToCamel("display_nameI18n", keys)).toEqual("displayNameI18n");
  });

  it("leaves the first character as it was", () => {
    expect(maybeSnakeToCamel("Foo_Bar", keys)).toEqual("FooBar");
  });

  it("does nothing is already camel", () => {
    expect(maybeSnakeToCamel("FooBar", keys)).toEqual("FooBar");
  });

  // deal with original protoc which converts
  // _uuid -> Uuid
  // __uuid -> Uuid
  // _uuid_foo -> UuidFoo
  it("converts snake to camel with first underscore", () => {
    expect(maybeSnakeToCamel("_uuid", { snakeToCamel: ["keys"] })).toEqual("Uuid");
  });

  it("converts snake to camel with first double underscore", () => {
    expect(maybeSnakeToCamel("__uuid", { snakeToCamel: ["keys"] })).toEqual("Uuid");
  });

  it("converts snake to camel with first underscore and camelize other", () => {
    expect(maybeSnakeToCamel("_uuid_foo", { snakeToCamel: ["keys"] })).toEqual("UuidFoo");
  });

  it("converts string to camel case respecting word separation, getAPIValue === getApiValue", () => {
    expect(camelCaseGrpc("GetAPIValue")).toEqual("getApiValue");
  });

  it("converts simple string to snake case, getApiValue === GET_API_VALUE", () => {
    expect(camelToSnake("GetApiValue")).toEqual("GET_API_VALUE");
  });

  it("converts string to snake case respecting word separation, getAPIValue === GET_API_VALUE", () => {
    expect(camelToSnake("getAPIValue")).toEqual("GET_API_VALUE");
  });

  it("converts string to snake case respecting number separation, getV1Foo === GET_V1_FOO", () => {
    expect(camelToSnake("getV1Foo")).toEqual("GET_V1_FOO");
  });

  describe("getFieldJsonName", () => {
    it("keeps snake case when jsonName is probably not set", () => {
      expect(getFieldJsonName({ name: "foo_bar", jsonName: "fooBar" }, { snakeToCamel: [], useJsonName: false })).toBe(
        "foo_bar",
      );
    });

    it("uses jsonName when it is set", () => {
      expect(getFieldJsonName({ name: "foo_bar", jsonName: "foo" }, { snakeToCamel: [], useJsonName: false })).toBe(
        "foo",
      );
    });

    it('uses jsonName when "useJsonName" is explicitly set', () => {
      expect(getFieldJsonName({ name: "foo_bar", jsonName: "foo" }, { snakeToCamel: [], useJsonName: true })).toBe(
        "foo",
      );
    });
  });

  describe("getFieldName", () => {
    it.each(["true", "client", "server"])("keeps numeric underscores with nestJs=%s", (nestJs) => {
      const options = optionsFromParameter(`nestJs=${nestJs}`);
      for (const [name, expected] of [
        ["message_test_30_100", "messageTest_30_100"],
        ["message_test", "messageTest"],
        ["message_30_test", "message_30Test"],
        ["message__30", "message__30"],
        ["display_nameI18n", "displayNameI18n"],
      ]) {
        expect(getFieldName({ name, jsonName: "" }, options)).toBe(expected);
      }
    });

    it.each([
      ["", "messageTest30100"],
      ["nestJs=false", "messageTest30100"],
      ["nestJs=true,snakeToCamel=false", "message_test_30_100"],
      ["nestJs=true,snakeToCamel=json", "message_test_30_100"],
      ["nestJs=true,snakeToCamel=keys", "messageTest_30_100"],
      ["nestJs=true,useJsonName=true", "customName"],
      ["nestJs=true,useJsonName=true,snakeToCamel=false", "customName"],
    ])("respects field naming options %s", (parameter, expected) => {
      expect(
        getFieldName({ name: "message_test_30_100", jsonName: "customName" }, optionsFromParameter(parameter)),
      ).toBe(expected);
    });

    it("chooses response keys that survive proto-loader serialization", () => {
      const service = loadSync(join(__dirname, "../integration/nestjs-field-names/field-names.proto"))[
        "hello.HelloService"
      ] as ServiceDefinition;
      const options = optionsFromParameter("nestJs=true");
      const response = {
        [getFieldName({ name: "message_test_30_100", jsonName: "messageTest30100" }, options)]: "numeric",
        [getFieldName({ name: "message_test", jsonName: "messageTest" }, options)]: "ordinary",
      };
      const method = service.TestUnary;
      expect(method.responseDeserialize(method.responseSerialize(response))).toEqual({
        messageTest_30_100: "numeric",
        messageTest: "ordinary",
      });
    });

    it("does not change JSON or non-field naming with nestJs", () => {
      const options = optionsFromParameter("nestJs=true");
      expect(getFieldJsonName({ name: "message_test_30_100", jsonName: "messageTest30100" }, options)).toBe(
        "messageTest30100",
      );
      expect(maybeSnakeToCamel("Message_30", options)).toBe("Message30");
    });

    it("keeps snake case when snakeToCamel and useJsonName are off", () => {
      expect(
        getFieldName({ name: "null_value", jsonName: "nullValue" }, optionsFromParameter("snakeToCamel=false")),
      ).toBe("null_value");
    });

    it('camelCases keys when "snakeToCamel" includes keys', () => {
      expect(
        getFieldName({ name: "null_value", jsonName: "nullValue" }, optionsFromParameter("snakeToCamel=keys")),
      ).toBe("nullValue");
    });

    it('uses jsonName when "useJsonName" is set, even if snakeToCamel is off', () => {
      expect(
        getFieldName(
          { name: "null_value", jsonName: "nullValue" },
          optionsFromParameter("snakeToCamel=false,useJsonName=true"),
        ),
      ).toBe("nullValue");
    });
  });
});
