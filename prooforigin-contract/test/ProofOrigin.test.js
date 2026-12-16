
const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("ProofOrigin", function () {
  async function deployFixture() {
    const [owner, manufacturer, distributor, stranger] =
      await ethers.getSigners();

    const Factory = await ethers.getContractFactory("ProofOrigin");
    const contract = await Factory.deploy();
    await contract.waitForDeployment();

    await contract.setAuthorized(manufacturer.address, true);
    await contract.setAuthorized(distributor.address, true);

    return { contract, owner, manufacturer, distributor, stranger };
  }

  it("sets the deployer as owner and authorized", async function () {
    const { contract, owner } = await deployFixture();

    expect(await contract.owner()).to.equal(owner.address);
    expect(await contract.authorized(owner.address)).to.equal(true);
  });

  it("registers a product and records its history", async function () {
    const { contract, manufacturer } = await deployFixture();
    const hash = ethers.keccak256(ethers.toUtf8Bytes("product metadata"));

    await expect(
      contract.connect(manufacturer).registerProduct(
        "Origin Sneakers",
        "ProofOrigin",
        hash,
        "Pune",
        "Initial registration"
      )
    ).to.emit(contract, "ProductRegistered");

    const product = await contract.getProduct(1);
    const history = await contract.getHistory(1);

    expect(product.name).to.equal("Origin Sneakers");
    expect(product.manufacturer).to.equal(manufacturer.address);
    expect(history.length).to.equal(1);
    expect(history[0].action).to.equal("PRODUCT_REGISTERED");
  });

  it("rejects unauthorized registration", async function () {
    const { contract, stranger } = await deployFixture();
    const hash = ethers.keccak256(ethers.toUtf8Bytes("product metadata"));

    await expect(
      contract.connect(stranger).registerProduct(
        "Fake Product",
        "Unknown Brand",
        hash,
        "Pune",
        "Attempt"
      )
    ).to.be.revertedWith("Not authorized");
  });

  it("allows the current holder to transfer custody", async function () {
    const { contract, manufacturer, distributor } =
      await deployFixture();

    const hash = ethers.keccak256(ethers.toUtf8Bytes("product metadata"));

    await contract.connect(manufacturer).registerProduct(
      "Origin Sneakers",
      "ProofOrigin",
      hash,
      "Pune",
      "Registered"
    );

    await contract.connect(manufacturer).updateProduct(
      1,
      distributor.address,
      1,
      "SHIPPED",
      "Mumbai",
      "Shipment dispatched"
    );

    const product = await contract.getProduct(1);
    const history = await contract.getHistory(1);

    expect(product.currentHolder).to.equal(distributor.address);
    expect(product.status).to.equal(1);
    expect(history.length).to.equal(2);
  });
});
