
 // SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

contract ProofOrigin {
    address public owner;
    uint256 public nextProductId = 1;

    enum Status {
        Registered,
        InTransit,
        Delivered,
        Recalled
    }

    struct Product {
        uint256 id;
        string name;
        string brand;
        bytes32 metadataHash;
        address manufacturer;
        address currentHolder;
        uint256 createdAt;
        Status status;
        bool exists;
    }

    struct HistoryEntry {
        address actor;
        string action;
        string location;
        uint256 timestamp;
        string notes;
    }

    mapping(address => bool) public authorized;
    mapping(uint256 => Product) private products;
    mapping(uint256 => HistoryEntry[]) private histories;

    event ParticipantAuthorization(
        address indexed participant,
        bool authorized
    );

    event ProductRegistered(
        uint256 indexed productId,
        address indexed manufacturer,
        bytes32 metadataHash
    );

    event ProductUpdated(
        uint256 indexed productId,
        address indexed actor,
        string action,
        Status status
    );

    event ProductDeactivated(uint256 indexed productId);

    modifier onlyOwner() {
        require(msg.sender == owner, "Owner only");
        _;
    }

    modifier onlyAuthorized() {
        require(authorized[msg.sender], "Not authorized");
        _;
    }

    constructor() {
        owner = msg.sender;
        authorized[msg.sender] = true;
    }

    function setAuthorized(
        address participant,
        bool enabled
    ) external onlyOwner {
        require(participant != address(0), "Invalid address");
        authorized[participant] = enabled;
        emit ParticipantAuthorization(participant, enabled);
    }

    function registerProduct(
        string calldata name,
        string calldata brand,
        bytes32 metadataHash,
        string calldata location,
        string calldata notes
    ) external onlyAuthorized returns (uint256) {
        require(bytes(name).length > 0, "Name required");
        require(bytes(brand).length > 0, "Brand required");
        require(metadataHash != bytes32(0), "Hash required");

        uint256 id = nextProductId++;

        products[id] = Product({
            id: id,
            name: name,
            brand: brand,
            metadataHash: metadataHash,
            manufacturer: msg.sender,
            currentHolder: msg.sender,
            createdAt: block.timestamp,
            status: Status.Registered,
            exists: true
        });

        histories[id].push(
            HistoryEntry({
                actor: msg.sender,
                action: "PRODUCT_REGISTERED",
                location: location,
                timestamp: block.timestamp,
                notes: notes
            })
        );

        emit ProductRegistered(id, msg.sender, metadataHash);
        return id;
    }

    function updateProduct(
        uint256 id,
        address newHolder,
        Status newStatus,
        string calldata action,
        string calldata location,
        string calldata notes
    ) external onlyAuthorized {
        Product storage p = products[id];

        require(p.exists, "Product not found");
        require(p.status != Status.Recalled, "Product recalled");
        require(p.currentHolder == msg.sender, "Not current holder");
        require(bytes(action).length > 0, "Action required");

        require(
            newStatus != Status.Recalled,
            "Use recallProduct"
        );

        if (newHolder != address(0)) {
            require(authorized[newHolder], "Holder not authorized");
            p.currentHolder = newHolder;
        }

        p.status = newStatus;

        histories[id].push(
            HistoryEntry({
                actor: msg.sender,
                action: action,
                location: location,
                timestamp: block.timestamp,
                notes: notes
            })
        );

        emit ProductUpdated(id, msg.sender, action, newStatus);
    }

    function recallProduct(
        uint256 id,
        string calldata reason,
        string calldata location
    ) external onlyOwner {
        Product storage p = products[id];

        require(p.exists, "Product not found");
        require(p.status != Status.Recalled, "Already recalled");
        require(bytes(reason).length > 0, "Reason required");

        p.status = Status.Recalled;

        histories[id].push(
            HistoryEntry({
                actor: msg.sender,
                action: "PRODUCT_RECALLED",
                location: location,
                timestamp: block.timestamp,
                notes: reason
            })
        );

        emit ProductUpdated(
            id,
            msg.sender,
            "PRODUCT_RECALLED",
            Status.Recalled
        );
    }

    function deactivateProduct(uint256 id) external onlyOwner {
        require(products[id].exists, "Product not found");
        products[id].exists = false;
        emit ProductDeactivated(id);
    }

    function getProduct(
        uint256 id
    ) external view returns (Product memory) {
        require(products[id].exists, "Product not found");
        return products[id];
    }

    function getHistory(
        uint256 id
    ) external view returns (HistoryEntry[] memory) {
        require(products[id].exists, "Product not found");
        return histories[id];
    }

    function getHistoryCount(
        uint256 id
    ) external view returns (uint256) {
        require(products[id].exists, "Product not found");
        return histories[id].length;
    }

    function isProductRegistered(
        uint256 id
    ) external view returns (bool) {
        return products[id].exists;
    }
}
