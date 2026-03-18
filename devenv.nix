{ pkgs, ... }:

{
  packages = with pkgs; [
    git
  ];

  languages = {
    javascript.enable = true;
    javascript.package = pkgs.nodejs_22;
    javascript.corepack.enable = true;
  };
}
