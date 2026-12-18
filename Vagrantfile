Vagrant.configure("2") do |config|
  config.vm.box = "ubuntu/jammy64"
  config.vm.hostname = "bookstore-lab"

  config.vm.provider "virtualbox" do |vb|
    vb.name = "Bookstore-DevOps-Lab"
    vb.memory = 4096
    vb.cpus = 2
  end

  config.vm.synced_folder ".", "/vagrant"
end
