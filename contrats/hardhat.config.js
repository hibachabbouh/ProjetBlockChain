require("@nomicfoundation/hardhat-toolbox");

module.exports = {
  solidity: {
    version: "0.8.24",
    settings: { evmVersion: "paris", optimizer: { enabled: true, runs: 200 } },
  },
  networks: {
    hardhat: { chainId: 42 },
    // PoW et PoA ne tournent jamais en même temps (même port).
    // Pas de clé privée ici : le compte Université est déverrouillé par Geth.
    pow: { url: "http://127.0.0.1:8545", chainId: 42 },
    poa: { url: "http://127.0.0.1:8545", chainId: 42 },
  },
};
