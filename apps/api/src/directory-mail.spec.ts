import { describe, expect, it, vi } from "vitest";
import { DirectoryService } from "./directory.service";
function setup(entries: unknown[]) {
  const connection = {
    id: "dc",
    enabled: true,
    groupAttribute: "cn",
    groupFilter:
      "(&(objectClass=group)(groupType:1.2.840.113556.1.4.803:=2147483648))",
    groupBaseDn: "OU=Security,DC=example,DC=com",
    userFilter: "(objectClass=user)",
    emailAttribute: "mail",
    loginAttribute: "sAMAccountName",
    usernameAttribute: "userPrincipalName",
    nestedGroups: true,
    baseDn: "DC=example,DC=com",
  };
  const prisma = {
    directoryConnection: {
      findMany: vi.fn().mockResolvedValue([connection]),
      findUnique: vi.fn().mockResolvedValue(connection),
    },
  };
  const client = {
    search: vi.fn().mockResolvedValue({ searchEntries: entries }),
    unbind: vi.fn().mockResolvedValue(undefined),
  };
  const service = new DirectoryService(prisma as never, {} as never);
  vi.spyOn(service as never, "bindWithFallback").mockResolvedValue({ client });
  return { service, client };
}
describe("AD mail recipients", () => {
  it("requires mail, never substitutes UPN, deduplicates", async () => {
    const h = setup([
      { mail: " Alice@example.com " },
      { mail: "alice@example.com" },
      { userPrincipalName: "no-mail@example.com" },
      { mail: "invalid" },
    ]);
    expect(
      await h.service.emailsForIdentities(["alice", "no-mail@example.com"]),
    ).toEqual(["alice@example.com"]);
    expect(h.client.search.mock.calls[0][1].filter).toContain("(mail=*)");
    expect(h.client.search.mock.calls[0][1].filter).toContain(
      "(!(userAccountControl:1.2.840.113556.1.4.803:=2))",
    );
  });
  it("resolves nested and primary group members with mail", async () => {
    const h = setup([{ mail: "member@example.com" }]);
    h.client.search.mockResolvedValueOnce({
      searchEntries: [{ primaryGroupToken: "513" }],
    });
    expect(
      await h.service.emailsForGroup("CN=Domain Users,DC=example,DC=com"),
    ).toEqual(["member@example.com"]);
    expect(h.client.search.mock.calls[1][1].filter).toContain(
      "(primaryGroupID=513)",
    );
    expect(h.client.search.mock.calls[1][1].filter).toContain(
      "memberOf:1.2.840.113556.1.4.1941:",
    );
  });
  it("does not silently swallow LDAP errors", async () => {
    const h = setup([]);
    h.client.search.mockRejectedValue(new Error("bind error"));
    await expect(h.service.emailsForGroup("CN=IT")).rejects.toThrow(
      "LDAP recipient resolution failed",
    );
    expect(h.client.unbind).toHaveBeenCalled();
  });
  it("searches distribution groups by email beyond the security-group OU without widening ACL search", async () => {
    const h = setup([
      {
        cn: "Tanger",
        dn: "CN=Tanger,OU=Mail,DC=example,DC=com",
        mail: "tanger@example.com",
      },
    ]);
    const found = await h.service.searchGroups("tanger@example.com", true);
    expect(found[0]).toMatchObject({
      name: "Tanger",
      email: "tanger@example.com",
    });
    expect(h.client.search.mock.calls[0][0]).toBe("DC=example,DC=com");
    expect(h.client.search.mock.calls[0][1].filter).toContain(
      "(mail=*tanger@example.com*)",
    );
    expect(h.client.search.mock.calls[0][1].filter).not.toContain("groupType");
    await h.service.searchGroups("Tanger");
    expect(h.client.search.mock.calls[1][1].filter).toContain("groupType");
  });
  it("returns directory names and user IDs for active distribution members", async () => {
    const h = setup([
      {
        mail: " Alice@example.com ",
        displayName: "Alice Example",
        userPrincipalName: "alice@login.example.com",
      },
      { mail: "alice@example.com" },
      { userPrincipalName: "no-mail@example.com" },
    ]);
    h.client.search.mockResolvedValueOnce({ searchEntries: [{}] });
    expect(
      await h.service.formGroupRecipients("dc", "CN=List,DC=example,DC=com"),
    ).toEqual({
      emails: ["alice@example.com"],
      members: [
        {
          email: "alice@example.com",
          displayName: "Alice Example",
          username: "alice@login.example.com",
        },
      ],
      count: 1,
    });
    expect(h.client.search.mock.calls[1][1].attributes).toEqual([
      "mail",
      "userPrincipalName",
      "displayName",
    ]);
    expect(h.client.search.mock.calls[1][1].filter).toContain(
      "(!(userAccountControl:1.2.840.113556.1.4.803:=2))",
    );
  });
  it("rejects group expansion outside the configured base", async () => {
    const h = setup([]);
    await expect(
      h.service.formGroupRecipients("dc", "CN=Other,DC=evil,DC=com"),
    ).rejects.toThrow("outside");
    expect(h.client.search).not.toHaveBeenCalled();
  });
  it("rejects oversized distribution lists instead of silently truncating them", async () => {
    const h = setup(
      Array.from({ length: 201 }, (_, n) => ({ mail: `user${n}@example.com` })),
    );
    h.client.search.mockResolvedValueOnce({ searchEntries: [{}] });
    await expect(
      h.service.formGroupRecipients("dc", "CN=All,DC=example,DC=com"),
    ).rejects.toThrow("limite est de 200");
  });
});
