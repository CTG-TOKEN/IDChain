// SPDX-License-Identifier: MIT
pragma solidity 0.8.39;

/// @notice Experimental, permissioned identity attestation and resource access registry.
/// @dev No biometric data, ID document, personal attribute, token, or payment is accepted.
///      Wallet addresses and lifecycle events still form public metadata. Not production KYC.
contract IdentityVerification {
    uint64 public constant MAX_VALIDITY = 365 days;
    address public admin;
    address public pendingAdmin;
    bool public paused;

    struct Issuer { bool active; uint64 epoch; }
    struct Identity { address issuer; uint64 issuerEpoch; uint64 expiresAt; uint64 version; bool revoked; }
    struct Resource { address manager; uint64 epoch; bool active; }
    struct Grant { uint64 expiresAt; uint64 identityVersion; uint64 resourceEpoch; }

    mapping(address => Issuer) public issuers;
    mapping(address => bool) public enrolled;
    mapping(address => Identity) private identities;
    mapping(bytes32 => Resource) public resources;
    mapping(bytes32 => mapping(address => Grant)) private grants;

    error Unauthorized();
    error InvalidInput();
    error InvalidExpiry();
    error InvalidState();
    error RegistryPaused();

    event AdminProposed(address indexed nextAdmin);
    event AdminTransferred(address indexed previousAdmin, address indexed newAdmin);
    event PauseChanged(bool paused);
    event IssuerChanged(address indexed issuer, bool active, uint64 epoch);
    event UserRegistered(address indexed user);
    event IdentityIssued(address indexed user, address indexed issuer, uint64 expiresAt, uint64 version);
    event IdentityRevoked(address indexed user, uint64 version);
    event ResourceChanged(bytes32 indexed resource, address indexed manager, bool active, uint64 epoch);
    event AccessGranted(bytes32 indexed resource, address indexed user, uint64 expiresAt);
    event AccessRevoked(bytes32 indexed resource, address indexed user);

    constructor() { admin = msg.sender; }
    modifier onlyAdmin() { if (msg.sender != admin) revert Unauthorized(); _; }
    modifier whenActive() { if (paused) revert RegistryPaused(); _; }

    function proposeAdmin(address next) external onlyAdmin {
        if (next == address(0) || next == admin) revert InvalidInput();
        pendingAdmin = next;
        emit AdminProposed(next);
    }
    function cancelAdminTransfer() external onlyAdmin {
        pendingAdmin = address(0);
        emit AdminProposed(address(0));
    }
    function acceptAdmin() external {
        if (msg.sender != pendingAdmin) revert Unauthorized();
        address old = admin;
        admin = msg.sender;
        pendingAdmin = address(0);
        emit AdminTransferred(old, msg.sender);
    }
    function setPaused(bool value) external onlyAdmin { paused = value; emit PauseChanged(value); }
    function setIssuer(address issuer, bool active) external onlyAdmin {
        if (issuer == address(0)) revert InvalidInput();
        Issuer storage entry = issuers[issuer];
        if (entry.active == active) revert InvalidState();
        entry.active = active;
        entry.epoch++;
        emit IssuerChanged(issuer, active, entry.epoch);
    }

    /// @notice Opt in with the calling wallet only. This is not identity verification.
    function registerUser() external whenActive {
        if (enrolled[msg.sender]) revert InvalidState();
        enrolled[msg.sender] = true;
        emit UserRegistered(msg.sender);
    }
    function issueIdentity(address user, uint64 expiresAt) external whenActive {
        Issuer memory issuer = issuers[msg.sender];
        if (!issuer.active) revert Unauthorized();
        if (user == address(0) || !enrolled[user]) revert InvalidInput();
        if (expiresAt <= block.timestamp || expiresAt > block.timestamp + MAX_VALIDITY) revert InvalidExpiry();
        Identity storage prior = identities[user];
        // An active, valid issuer's credential cannot be overwritten by a competing issuer.
        if (_isValid(prior) && prior.issuer != msg.sender) revert Unauthorized();
        uint64 version = prior.version + 1;
        identities[user] = Identity(msg.sender, issuer.epoch, expiresAt, version, false);
        emit IdentityIssued(user, msg.sender, expiresAt, version);
    }
    function revokeIdentity(address user) external {
        Identity storage id = identities[user];
        if (id.version == 0 || id.revoked) revert InvalidState();
        if (msg.sender != user && msg.sender != admin && msg.sender != id.issuer) revert Unauthorized();
        id.revoked = true;
        emit IdentityRevoked(user, id.version);
    }
    /// @notice Withdraw current membership; an issuer cannot reissue until the wallet opts in again.
    function withdraw() external {
        if (!enrolled[msg.sender]) revert InvalidState();
        enrolled[msg.sender] = false;
        Identity storage id = identities[msg.sender];
        if (id.version != 0 && !id.revoked) {
            id.revoked = true;
            emit IdentityRevoked(msg.sender, id.version);
        }
    }
    function _isValid(Identity memory id) private view returns (bool) {
        Issuer memory issuer = issuers[id.issuer];
        return id.version != 0 && !id.revoked && id.expiresAt > block.timestamp &&
            issuer.active && issuer.epoch == id.issuerEpoch;
    }
    function verifyIdentity(address user) public view returns (bool) {
        return !paused && enrolled[user] && _isValid(identities[user]);
    }
    function identityStatus(address user) external view returns (
        bool optedIn, bool valid, address issuer, uint64 expiresAt, uint64 version
    ) {
        Identity memory id = identities[user];
        return (enrolled[user], verifyIdentity(user), id.issuer, id.expiresAt, id.version);
    }

    /// @notice Assign or rotate a manager. Use opaque random service identifiers, not personal data.
    /// @dev Any change invalidates all prior grants for this resource.
    function setResource(bytes32 resource, address manager, bool active) external onlyAdmin {
        if (resource == bytes32(0) || (active && manager == address(0))) revert InvalidInput();
        Resource storage r = resources[resource];
        if (r.manager == manager && r.active == active) revert InvalidState();
        r.manager = manager;
        r.active = active;
        r.epoch++;
        emit ResourceChanged(resource, manager, active, r.epoch);
    }
    function grantAccess(bytes32 resource, address user, uint64 expiresAt) external whenActive {
        Resource memory r = resources[resource];
        if (!r.active || r.manager != msg.sender) revert Unauthorized();
        if (!verifyIdentity(user)) revert InvalidState();
        Identity memory id = identities[user];
        if (expiresAt <= block.timestamp || expiresAt > id.expiresAt) revert InvalidExpiry();
        grants[resource][user] = Grant(expiresAt, id.version, r.epoch);
        emit AccessGranted(resource, user, expiresAt);
    }
    function revokeAccess(bytes32 resource, address user) external {
        Resource memory r = resources[resource];
        if (msg.sender != admin && msg.sender != r.manager && msg.sender != user) revert Unauthorized();
        if (grants[resource][user].expiresAt == 0) revert InvalidState();
        delete grants[resource][user];
        emit AccessRevoked(resource, user);
    }
    function checkAccess(address user, bytes32 resource) public view returns (bool) {
        Resource memory r = resources[resource];
        Grant memory g = grants[resource][user];
        return r.active && verifyIdentity(user) && g.expiresAt > block.timestamp &&
            g.resourceEpoch == r.epoch && g.identityVersion == identities[user].version;
    }
    function requestAccess(bytes32 resource) external view returns (bool) {
        return checkAccess(msg.sender, resource);
    }
}
