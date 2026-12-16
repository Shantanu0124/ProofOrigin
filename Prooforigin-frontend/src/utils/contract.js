
import { ethers } from "ethers";
import artifact from "../abi/ProofOrigin.json";

export const CONTRACT_ADDRESS =
  "0xde2B25b949F265A20aE24D1d80D7dBf9223ee9A6";

export const CONTRACT_ABI = artifact.abi;

export async function connectWallet() {
  if (!window.ethereum) {
    throw new Error("MetaMask is not installed.");
  }

  const provider = new ethers.BrowserProvider(window.ethereum);

  await provider.send("eth_requestAccounts", []);

  const network = await provider.getNetwork();

  if (network.chainId !== 11155111n) {
    throw new Error("Please switch MetaMask to Sepolia Testnet.");
  }

  const signer = await provider.getSigner();
  const address = await signer.getAddress();

  return { provider, signer, address };
}

export function getContract(signerOrProvider) {
  return new ethers.Contract(
    CONTRACT_ADDRESS,
    CONTRACT_ABI,
    signerOrProvider
  );
}

export async function getUserRole(address) {
  if (!window.ethereum) {
    throw new Error("MetaMask is not installed.");
  }

  if (!address) {
    throw new Error("Wallet address is required.");
  }

  const provider = new ethers.BrowserProvider(window.ethereum);
  const network = await provider.getNetwork();

  if (network.chainId !== 11155111n) {
    throw new Error("Please switch MetaMask to Sepolia Testnet.");
  }

  const contract = getContract(provider);

  const owner = await contract.owner();
  const isAuthorized = await contract.authorized(address);

  if (address.toLowerCase() === owner.toLowerCase()) {
    return "manufacturer";
  }

  if (isAuthorized) {
    return "distributor";
  }

  return "public";
}
